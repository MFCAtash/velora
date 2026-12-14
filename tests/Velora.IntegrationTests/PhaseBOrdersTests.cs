using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Contracts.Events;
using Velora.Commerce.Infrastructure;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;
using Velora.Inventory.Domain;
using Velora.Inventory.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Phase B order saga: finance confirmation creates a uniquely numbered order,
/// the inventory module hard-reserves the vehicle, outcomes flow back onto the
/// order timeline, staff transitions are role-gated, and a vehicle conflict
/// compensates the losing order to Cancelled. Driven through the real outbox
/// claim + dispatcher (relay is disabled in the test factory).
/// </summary>
[DatabaseReset]
public sealed class PhaseBOrdersTests : IAsyncDisposable
{
    private const string VehicleId = "bmw-m5-g90-2026";

    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(PhaseBOrdersTests));

    [DatabaseFact]
    public async Task FinanceConfirmed_CreatesNumberedOrder_ReservesVehicle_AndWalksLifecycle()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        await using var finance = await TestAuth.SignInAsync(_factory, Roles.Finance);

        var (_, quotationId, total) = await CreateAcceptedQuotationAsync(customer, admin);
        await ConfirmFinanceAsync(finance, quotationId, total, "BANK-PHASEB-1");

        await DispatchPendingSagaMessagesAsync();

        var orders = await admin.Client.GetFromJsonAsync<JsonElement>("/api/v1/commerce/sales/orders");
        var order = Assert.Single(orders.EnumerateArray().ToList());
        var orderId = order.GetProperty("id").GetGuid();
        Assert.Equal($"VEL-{DateTimeOffset.UtcNow.Year}-000001", order.GetProperty("orderNumber").GetString());
        Assert.Equal("Confirmed", order.GetProperty("status").GetString());
        Assert.Equal("Reserved", order.GetProperty("sagaStep").GetString());
        Assert.Equal(VehicleId, order.GetProperty("vehicleId").GetString());
        Assert.NotEqual(JsonValueKind.Null, order.GetProperty("vehicleReservedAt").ValueKind);

        // Inventory holds exactly one active hard reservation for this order.
        using (var scope = _factory.Services.CreateScope())
        {
            var inventory = scope.ServiceProvider.GetRequiredService<InventoryDbContext>();
            var reservation = Assert.Single(await inventory.VehicleReservations.AsNoTracking().ToListAsync());
            Assert.Equal(VehicleReservationStatus.Active, reservation.Status);
            Assert.Equal(orderId, reservation.OrderId);
            Assert.Equal(VehicleId, reservation.VehicleId);
        }

        // Outbox produced the saga events in order.
        using (var scope = _factory.Services.CreateScope())
        {
            var commerce = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
            var types = await commerce.OutboxMessages.AsNoTracking().Select(m => m.Type).ToListAsync();
            Assert.Contains("commerce.order.confirmed", types);
            Assert.Contains("inventory.vehicle_reservation.created", types);

            // The typed contract (step 0.1) deserializes the real row payload.
            var confirmedRow = await commerce.OutboxMessages.AsNoTracking()
                .SingleAsync(m => m.Type == OrderConfirmed.MessageType);
            var confirmedEvent = OutboxJson.Deserialize<OrderConfirmed>(confirmedRow.Payload);
            Assert.Equal(orderId, confirmedEvent.OrderId);
            Assert.Equal(VehicleId, confirmedEvent.VehicleId);
            Assert.Equal(order.GetProperty("orderNumber").GetString(), confirmedEvent.OrderNumber);

            var reservedRow = await commerce.OutboxMessages.AsNoTracking()
                .SingleAsync(m => m.Type == Velora.Inventory.Contracts.Events.VehicleReservationCreated.MessageType);
            var reservedEvent = OutboxJson.Deserialize<Velora.Inventory.Contracts.Events.VehicleReservationCreated>(reservedRow.Payload);
            Assert.Equal(orderId, reservedEvent.OrderId);
            Assert.Equal(VehicleId, reservedEvent.VehicleId);
        }

        // Timeline: creation milestone, then reservation milestone.
        var timeline = await admin.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/orders/{orderId}/timeline");
        var kinds = timeline.EnumerateArray().Select(t => t.GetProperty("kind").GetString()).ToList();
        Assert.Equal("Created", kinds[0]);
        Assert.Contains("VehicleReserved", kinds);

        // Redelivery of the finance event is a no-op (business idempotency).
        await RedeliverFinanceConfirmedAsync(quotationId);
        using (var scope = _factory.Services.CreateScope())
        {
            var commerce = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
            Assert.Equal(1, await commerce.Orders.CountAsync());
        }

        // Legal lifecycle walk; skipping states is rejected.
        var skip = await admin.PostJsonAsync($"/api/v1/commerce/sales/orders/{orderId}/transitions", new { toStatus = "Completed", note = "skip" });
        Assert.Equal(HttpStatusCode.Conflict, skip.StatusCode);

        foreach (var next in new[] { "Preparation", "Logistics", "Delivered", "Completed" })
        {
            var step = await admin.PostJsonAsync($"/api/v1/commerce/sales/orders/{orderId}/transitions", new { toStatus = next, note = $"move to {next}" });
            Assert.Equal(HttpStatusCode.OK, step.StatusCode);
        }

        var completed = await admin.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/orders/{orderId}");
        Assert.Equal("Completed", completed.GetProperty("status").GetString());

        var customerView = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/orders/{orderId}");
        Assert.Equal("Completed", customerView.GetProperty("status").GetString());
    }

    [DatabaseFact]
    public async Task SecondOrderForSameVehicle_IsCompensatedToCancelled()
    {
        await using var customer1 = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var customer2 = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        await using var finance = await TestAuth.SignInAsync(_factory, Roles.Finance);

        var (_, quotation1, total1) = await CreateAcceptedQuotationAsync(customer1, admin);
        var (_, quotation2, total2) = await CreateAcceptedQuotationAsync(customer2, admin);
        await ConfirmFinanceAsync(finance, quotation1, total1, "BANK-PHASEB-A");
        await ConfirmFinanceAsync(finance, quotation2, total2, "BANK-PHASEB-B");

        await DispatchPendingSagaMessagesAsync();

        var orders = await admin.Client.GetFromJsonAsync<JsonElement>("/api/v1/commerce/sales/orders");
        var list = orders.EnumerateArray().ToList();
        Assert.Equal(2, list.Count);
        var numbers = list.Select(o => o.GetProperty("orderNumber").GetString()).OrderBy(x => x).ToList();
        Assert.Equal($"VEL-{DateTimeOffset.UtcNow.Year}-000001", numbers[0]);
        Assert.Equal($"VEL-{DateTimeOffset.UtcNow.Year}-000002", numbers[1]);

        var reserved = Assert.Single(list, o => o.GetProperty("sagaStep").GetString() == "Reserved");
        var cancelled = Assert.Single(list, o => o.GetProperty("status").GetString() == "Cancelled");
        Assert.Equal("Confirmed", reserved.GetProperty("status").GetString());
        Assert.Equal("Cancelled", cancelled.GetProperty("sagaStep").GetString());

        var cancelledId = cancelled.GetProperty("id").GetGuid();
        var cancelledTimeline = await admin.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/orders/{cancelledId}/timeline");
        Assert.Contains(cancelledTimeline.EnumerateArray(), t => t.GetProperty("kind").GetString() == "VehicleReservationFailed");

        using var scope = _factory.Services.CreateScope();
        var inventory = scope.ServiceProvider.GetRequiredService<InventoryDbContext>();
        var reservations = await inventory.VehicleReservations.AsNoTracking().ToListAsync();
        var active = Assert.Single(reservations, r => r.Status == VehicleReservationStatus.Active);
        Assert.Equal(reserved.GetProperty("id").GetGuid(), active.OrderId);
    }

    [DatabaseFact]
    public async Task OrderAccess_RbacIdor_DeliveryAndCancelReleasesReservation()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var otherCustomer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        await using var finance = await TestAuth.SignInAsync(_factory, Roles.Finance);

        var (_, quotationId, total) = await CreateAcceptedQuotationAsync(customer, admin);
        await ConfirmFinanceAsync(finance, quotationId, total, "BANK-PHASEB-9");
        await DispatchPendingSagaMessagesAsync();

        var orders = await admin.Client.GetFromJsonAsync<JsonElement>("/api/v1/commerce/sales/orders");
        var orderId = orders.EnumerateArray().Single().GetProperty("id").GetGuid();

        // Anti-IDOR: another customer gets 404 (no existence leak).
        var idorOrder = await otherCustomer.Client.GetAsync($"/api/v1/commerce/sales/orders/{orderId}");
        Assert.Equal(HttpStatusCode.NotFound, idorOrder.StatusCode);
        var idorTimeline = await otherCustomer.Client.GetAsync($"/api/v1/commerce/sales/orders/{orderId}/timeline");
        Assert.Equal(HttpStatusCode.NotFound, idorTimeline.StatusCode);

        // Customers cannot drive transitions (Order:update is staff-only).
        var customerTransition = await customer.PostJsonAsync($"/api/v1/commerce/sales/orders/{orderId}/transitions", new { toStatus = "Preparation", note = "try" });
        Assert.Equal(HttpStatusCode.Forbidden, customerTransition.StatusCode);

        // Staff sets delivery details; timeline records the update.
        var scheduledAt = DateTimeOffset.UtcNow.AddDays(5);
        var deliveryResponse = await admin.PutJsonAsync($"/api/v1/commerce/sales/orders/{orderId}/delivery", new
        {
            city = "Tehran",
            address = "12 Valiasr St",
            scheduledAt,
            notes = "Call before dispatch",
        });
        Assert.Equal(HttpStatusCode.OK, deliveryResponse.StatusCode);
        var delivery = await deliveryResponse.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Tehran", delivery.GetProperty("city").GetString());
        Assert.Equal("12 Valiasr St", delivery.GetProperty("address").GetString());

        var timeline = await admin.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/orders/{orderId}/timeline");
        Assert.Contains(timeline.EnumerateArray(), t => t.GetProperty("kind").GetString() == "DeliveryUpdated");

        // Staff cancellation compensates the saga and releases the vehicle.
        var cancel = await admin.PostJsonAsync($"/api/v1/commerce/sales/orders/{orderId}/transitions", new { toStatus = "Cancelled", note = "customer asked to cancel" });
        Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        await DispatchPendingSagaMessagesAsync();

        using (var scope = _factory.Services.CreateScope())
        {
            var inventory = scope.ServiceProvider.GetRequiredService<InventoryDbContext>();
            var reservation = await inventory.VehicleReservations.AsNoTracking().SingleAsync();
            Assert.Equal(VehicleReservationStatus.Released, reservation.Status);
        }

        // Terminal state never reopens.
        var reopen = await admin.PostJsonAsync($"/api/v1/commerce/sales/orders/{orderId}/transitions", new { toStatus = "Preparation", note = "reopen" });
        Assert.Equal(HttpStatusCode.Conflict, reopen.StatusCode);
    }

    private static async Task<(Guid PurchaseRequestId, Guid QuotationId, decimal Total)> CreateAcceptedQuotationAsync(TestAuth customer, TestAuth admin)
    {
        var createResponse = await customer.PostJsonAsync("/api/v1/commerce/sales/purchase-requests", new
        {
            vehicleId = VehicleId,
            customerName = "Ali Rezaei",
            customerEmail = "ali@example.com",
            customerPhone = "+989121234567",
            note = "Interested in verified availability.",
        });
        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);
        var created = await createResponse.Content.ReadFromJsonAsync<JsonElement>();
        var purchaseRequestId = created.GetProperty("id").GetGuid();

        var quotationResponse = await admin.PostJsonAsync($"/api/v1/commerce/sales/leads/{purchaseRequestId}/quotations", new
        {
            trimName = "Verified trim",
            currency = "USD",
            basePrice = 120_000m,
            additionalPrice = 3_500m,
            tax = 2_500m,
            priceVerifiedBy = "spoofed",
            notes = "Price verified against human source; valid 14 days.",
        });
        Assert.Equal(HttpStatusCode.OK, quotationResponse.StatusCode);
        var quotation = await quotationResponse.Content.ReadFromJsonAsync<JsonElement>();
        var quotationId = quotation.GetProperty("id").GetGuid();
        var total = quotation.GetProperty("snapshot").GetProperty("total").GetDecimal();

        var accept = await customer.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotationId}/accept", new { });
        Assert.Equal(HttpStatusCode.OK, accept.StatusCode);

        return (purchaseRequestId, quotationId, total);
    }

    private static async Task ConfirmFinanceAsync(TestAuth finance, Guid quotationId, decimal total, string bankReference)
    {
        var response = await finance.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotationId}/confirm-finance", new
        {
            bankTransferReference = bankReference,
            amount = total,
            currency = "USD",
            paidAt = DateTimeOffset.UtcNow.AddMinutes(-5),
            notes = "Bank transfer verified by finance.",
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    /// <summary>Claims due outbox rows and dispatches them through the real dispatcher until drained.</summary>
    private async Task DispatchPendingSagaMessagesAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var source = scope.ServiceProvider.GetRequiredService<IOutboxRelaySource>();
        var dispatcher = scope.ServiceProvider.GetRequiredService<IOutboxDispatcher>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        for (var round = 0; round < 8; round++)
        {
            var batch = await source.ClaimBatchAsync(500, clock.UtcNow);
            if (batch.Count == 0)
            {
                return;
            }

            foreach (var item in batch)
            {
                await dispatcher.DispatchAsync(item);
                await source.MarkProcessedAsync(item.Id, clock.UtcNow);
            }
        }
    }

    private async Task RedeliverFinanceConfirmedAsync(Guid quotationId)
    {
        using var scope = _factory.Services.CreateScope();
        var commerce = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
        var row = await commerce.OutboxMessages.AsNoTracking().SingleAsync(m => m.Type == "sales.finance.confirmed");
        var item = new OutboxRelayItem(row.Id, row.Module, row.Type, row.Payload, row.OccurredAt, 0, null, null);
        var dispatcher = scope.ServiceProvider.GetRequiredService<IOutboxDispatcher>();
        await dispatcher.DispatchAsync(item);
        _ = quotationId;
    }

    public async ValueTask DisposeAsync() => await _factory.DisposeAsync();
}

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Velora.Commerce.Application.Payments;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Forces <see cref="PaymentsOptions.EnsureValid"/> (and the demo-in-production refusal) during
/// host startup by resolving the registered <see cref="IPaymentMethod"/> once.
/// </summary>
internal sealed class PaymentsStartupValidation(IServiceProvider services) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        _ = services.GetRequiredService<IPaymentMethod>();
        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}

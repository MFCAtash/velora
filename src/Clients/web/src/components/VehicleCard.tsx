import { useState } from 'react';
import type { VehicleCard as Vehicle } from '../api/catalog';

const availabilityLabels: Record<string, string> = {
  InStock: 'موجود در انبار',
  Available: 'قابل سفارش',
  Reserved: 'رزرو شده',
  OutOfStock: 'ناموجود',
  OnRequest: 'بر اساس درخواست',
  Discontinued: 'توقف تولید'
};

const numberFormatter = new Intl.NumberFormat('fa-IR');

function formatPrice(price: Vehicle['price']): string {
  if (price.amount == null) {
    return 'قیمت با تماس';
  }

  return `${numberFormatter.format(price.amount)} ${price.currency}`;
}

export function VehicleCard({ vehicle }: { vehicle: Vehicle }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = vehicle.image !== null && !imageFailed;
  const trimName = vehicle.trimName?.trim();
  const showTrim = Boolean(trimName) && trimName?.toLowerCase() !== vehicle.modelName.toLowerCase();

  return (
    <article className="vehicle-card">
      <div className="vehicle-media">
        {showImage ? (
          <img
            src={vehicle.image?.src}
            alt={vehicle.image?.alt ?? ''}
            loading="lazy"
            width={640}
            height={420}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="vehicle-media-fallback" aria-hidden="true">
            <span>{vehicle.brandName}</span>
            <strong>{vehicle.modelName}</strong>
          </div>
        )}
        <span className="availability-pill">
          {availabilityLabels[vehicle.availability] ?? vehicle.availability}
        </span>
      </div>

      <div className="vehicle-body">
        <p className="vehicle-eyebrow">
          {vehicle.brandName} · {vehicle.generation ?? '—'} · {vehicle.modelYear}
        </p>
        <h3>
          {vehicle.modelName}
          {showTrim ? <span>{trimName}</span> : null}
        </h3>

        <dl className="vehicle-specs">
          <div>
            <dt>قدرت</dt>
            <dd>{vehicle.powerHp ? `${numberFormatter.format(vehicle.powerHp)} اسب بخار` : '—'}</dd>
          </div>
          <div>
            <dt>سوخت</dt>
            <dd>{vehicle.fuelType}</dd>
          </div>
          <div>
            <dt>دیفرانسیل</dt>
            <dd>{vehicle.drivetrain}</dd>
          </div>
        </dl>

        <div className="vehicle-footer">
          <p className="vehicle-price">{formatPrice(vehicle.price)}</p>
          <a className="button" href={`/vehicles/${vehicle.seo.slug}`}>
            مشاهده
          </a>
        </div>
      </div>
    </article>
  );
}

// Tek yönlü, ağ ve veritabanı erişimi olmayan dönüşüm. AI isteğine bağlanmaz.
import { studentBadgeLevels, studentBadgeProgress } from '../../../js/student-badges.js';
import businesses from '../../../data/isletmeler.json' with { type: 'json' };
import packages from '../../../data/urunler.json' with { type: 'json' };

const businessBadges = new Set(['ogrenci-dostu', 'guvenilir-esnaf', 'sifir-atik-elcisi']);
const statuses = new Map([
  ['confirmed', 'reserved'],
  ['active', 'reserved'],
  ['reserved', 'reserved'],
  ['picked_up', 'delivered'],
  ['cancelled', 'canceled'],
  ['no_show', 'noShow'],
]);
const types = new Map([['paket-ayirt', 'standard'], ['askida-paket', 'askida']]);
const metadata = { schemaVersion: 1, currency: 'TRY', moneyUnit: 'kuruş' };
function check(ok) {
  if (!ok) throw new Error('invalid_web_record');
}
function id(value) {
  check(typeof value === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value));
  return value;
}
function count(value) {
  check(Number.isSafeInteger(value) && value >= 0);
  return value;
}
function timestamp(value) {
  check(
    typeof value === 'string' && /T.*(Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value)),
  );
  return new Date(value).toISOString();
}
function badge(value) {
  check(value == null || businessBadges.has(value));
  return value ?? null;
}

// Kurallar ve veriler birlikte sürümlenir. Eski CRM eşikleri karşılık olarak kullanılmaz.
export function catalogSnapshot() {
  return {
    metadata: { ...metadata, source: 'sonlokma-web', prototype: true },
    rules: {
      studentBadges: studentBadgeLevels.map((b) => ({
        id: b.asset,
        name: b.name,
        minPackages: b.min,
        maxPackages: b.max,
        description: b.description,
      })),
      businessBadgeIds: [...businessBadges],
    },
    catalog: {
      businesses: businesses.map((b) => ({
        id: b.id,
        name: b.ad,
        address: b.adres,
        addressVerified: b.adresDogrulamaDurumu === 'doğrulandı',
        partnershipVerified: b.dogrulamaDurumu === 'doğrulandı',
        latitude: b.enlem,
        longitude: b.boylam,
        mapRatingCatalog: b.temsiliHarita?.puan ?? null,
        ratingStatus: 'catalog_reference',
        trustScorePercent: null,
        badgeId: null,
        phone: b.telefon,
      })),
      packages: packages.map((p) => {
        check(businesses.some((b) => b.id === p.isletmeId && b.urunIdleri.includes(p.id)));
        return {
          id: p.id,
          businessId: p.isletmeId,
          name: p.ad,
          category: p.kategori,
          description: p.kisaAciklama,
          contents: [...p.icerikler],
          possibleAllergens: p.olasiAlerjenler,
          allergensVerified: false,
          priceKurus: count(p.fiyat * 100),
          imagePath: p.gorsel,
        };
      }),
    },
  };
}

function student(row) {
  const n = count(row.deliveredPackages);
  check(
    ['approved', 'pending', 'not_submitted', 'rejected', 'resubmit_required'].includes(
      row.verification_status,
    ),
  );
  return {
    id: id(row.profile_id),
    createdAt: timestamp(row.created_at),
    verificationStatus: row.verification_status === 'approved' ? 'verified' : 'pending',
    webVerificationStatus: row.verification_status,
    rescuedPackageCount: n,
    studentBadgeId: studentBadgeProgress(n).current.asset,
  };
}
function business(row) {
  check(
    typeof row.name === 'string' && row.name.trim() && typeof row.category === 'string' &&
      ['approved', 'pending', 'restricted', 'suspended', 'rejected'].includes(row.verification_status),
  );
  return {
    id: id(row.id),
    name: row.name,
    category: row.category,
    status: row.verification_status,
    createdAt: timestamp(row.created_at),
    badgeId: badge(row.badgeId),
  };
}
function product(row) {
  check(
    typeof row.name === 'string' && row.name.trim() && typeof row.category === 'string' &&
      typeof row.is_published === 'boolean',
  );
  return {
    id: id(row.id),
    businessId: id(row.business_id),
    name: row.name,
    category: row.category,
    currentPriceKurus: count(row.unit_price_kurus),
    active: row.is_published,
  };
}

function order(row) {
  const status = statuses.get(row.status), type = types.get(row.type);
  check(status && type && Array.isArray(row.items) && row.items.length > 0);
  const reservation = {
    id: id(row.id),
    businessId: id(row.businessId),
    studentId: type === 'askida' && row.studentId == null ? null : id(row.studentId),
    status,
    type,
    bookedAt: timestamp(row.bookedAt),
    scheduledAt: timestamp(row.pickupAt),
    deliveredAt: status === 'delivered' ? timestamp(row.deliveredAt) : null,
    canceledAt: status === 'canceled' ? timestamp(row.canceledAt) : null,
    canceledBy: status === 'canceled' ? row.canceledBy : null,
  };
  check([null, 'student', 'business'].includes(reservation.canceledBy));
  const ids = new Set();
  const reservationItems = row.items.map((item) => {
    check(item.businessId === row.businessId && !ids.has(item.id) && count(item.quantity) > 0);
    ids.add(item.id);
    const deliveredQuantity = count(item.deliveredQuantity ?? (status === 'delivered' ? item.quantity : 0));
    check(deliveredQuantity <= item.quantity && (status === 'delivered' || deliveredQuantity === 0));
    return {
      id: id(item.id),
      reservationId: reservation.id,
      packageId: id(item.productId),
      quantity: item.quantity,
      deliveredQuantity,
      unitPriceAtBookingKurus: count(item.unitPriceAtBookingKurus),
    };
  });
  if (row.originalTotalKurus != null) {
    const gross = count(row.originalTotalKurus);
    const discount = count(row.couponDiscountKurus);
    const net = count(row.totalKurus);
    check(gross === reservationItems.reduce((sum, line) => sum + line.quantity * line.unitPriceAtBookingKurus, 0));
    check(gross === net + discount);
    const level = studentBadgeLevels.find(b => b.tier === row.rewardTier);
    check(discount ? type === 'standard' && level && Math.round(gross * level.discount / 100) === discount
      : row.rewardTier == null && row.couponUsedAt == null);
    Object.assign(reservation, { originalTotalKurus: gross, couponDiscountKurus: discount, totalKurus: net,
      rewardBadgeId: level?.asset ?? null, couponUsedAt: discount ? timestamp(row.couponUsedAt) : null });
  }
  return { reservations: [reservation], reservationItems };
}

// REV-46: yalnızca kalıcı sunucu kayıtları ve aynı işlemde belirlenen kaynak revizyonu.
export function webEvent(kind, row, revision, occurredAt) {
  check(
    row?.is_demo === false && !row.prototype && !row.nameIsSynthetic && row.pickup?.source !== 'simulation',
  );
  const version = count(revision);
  let data;
  switch (kind) {
    case 'student':
      data = { students: [student(row)] };
      break;
    case 'business':
      data = { businesses: [business(row)] };
      break;
    case 'package':
      data = { packages: [product(row)] };
      break;
    case 'order':
      data = order(row);
      break;
    case 'donor':
      data = { donors: [{ id: id(row.donor_id), verifiedAt: timestamp(row.verified_at) }] };
      break;
    case 'donation': {
      check(row.status === 'confirmed' && count(row.quantity) > 0);
      check(count(row.unit_price_kurus) * row.quantity === count(row.total_kurus));
      check(count(row.waiting) + count(row.reserved) + count(row.delivered) === row.quantity);
      data = { donations: [{
        id: id(row.id), donorId: id(row.donor_id), number: id(row.number),
        productId: id(row.catalog_product), businessId: id(row.catalog_shop),
        quantity: row.quantity, unitPriceKurus: row.unit_price_kurus, totalKurus: row.total_kurus,
        bookedAt: timestamp(row.booked_at), status: row.status,
        waiting: row.waiting, reserved: row.reserved, delivered: row.delivered,
      }] };
      break;
    }
    default:
      throw new Error('unsupported_record');
  }
  const sourceId = Object.values(data)[0][0].id;
  return {
    ...metadata,
    source: 'sonlokma-web',
    kind,
    revision: version,
    occurredAt: timestamp(occurredAt),
    eventId: ['sonlokma-web', kind, sourceId, version].join(':'),
    data,
  };
}

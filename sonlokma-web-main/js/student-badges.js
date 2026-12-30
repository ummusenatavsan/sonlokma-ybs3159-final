const levels = [
  {
    name: 'Yeni Kurtarıcı', min: 0, asset: 'yeni-kurtarici', alt: 'Kalkan taşıyan SonLokma maskotu',
    description: 'Gıda israfını azaltma yolculuğunun başlangıç rozeti.', discount: 10, couponCode: 'HOSGELDIN10',
  },
  {
    name: 'Bilinçli Tüketici', min: 3, asset: 'bilincli-tuketici', alt: 'Kontrol listesi taşıyan SonLokma maskotu',
    description: 'Gün sonu yiyeceklerini değerlendirmeyi alışkanlığa dönüştürenlere.', discount: 15, couponCode: 'KURTARICI15',
  },
  {
    name: 'Dayanışma Dostu', min: 7, asset: 'dayanisma-dostu', alt: 'Büyük bir kalbe sarılan SonLokma maskotu',
    description: 'Yerel işletmelerle kampüs arasındaki dayanışmayı destekleyenlere.', discount: 20, couponCode: 'KAMPUS20',
  },
  {
    name: 'SonLokma Elçisi', min: 15, asset: 'sonlokma-elcisi', alt: 'Megafon taşıyan SonLokma maskotu',
    description: 'Yiyeceklerin değerini koruma yolculuğunda en üst seviyeye ulaşanlara.', discount: 25, couponCode: 'LIDER25',
  },
];

// Eşikler sunucudaki reward_levels ile aynıdır.
export const studentBadgeLevels = levels.map((level, index) => Object.freeze({
  ...level,
  max: levels[index + 1] ? levels[index + 1].min - 1 : null,
  tier: index + 1,
  image: `assets/image/rozet/${level.asset}.webp`,
}));

export function studentBadgeProgress(orderedPackages, earnedTier = 1) {
  const count = Number.isSafeInteger(orderedPackages) && orderedPackages >= 0 ? orderedPackages : 0;
  const current = studentBadgeLevels.findLast((level) => level.min <= count || level.tier <= earnedTier);
  const next = studentBadgeLevels[current.tier] ?? null;
  return { count, current, next, value: Math.max(0, count - current.min), max: next ? next.min - current.min : 1 };
}

export function orderedPackageCount(orders) {
  return orders.reduce((total, order) => {
    const placed = ['active', 'reserved', 'awaiting_pickup', 'ready', 'picked_up'].includes(order.status);
    return placed && Number.isSafeInteger(order.quantity) && order.quantity > 0 ? total + order.quantity : total;
  }, 0);
}

export function summarizeDeliveredOrders(orders) {
  return orders.reduce((summary, order) => {
    if (order.status !== 'picked_up' || !Number.isSafeInteger(order.quantity) || order.quantity <= 0) return summary;
    summary.packages += order.quantity;
    if (Number.isSafeInteger(order.originalTotalKurus) && Number.isSafeInteger(order.paidTotalKurus)
        && order.originalTotalKurus >= 0 && order.paidTotalKurus >= 0) {
      summary.savingsKurus += Math.max(0, order.originalTotalKurus - order.paidTotalKurus);
    }
    return summary;
  }, { packages: 0, savingsKurus: 0 });
}

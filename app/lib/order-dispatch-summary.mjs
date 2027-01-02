export const clean = value => String(value ?? '').replace(/[\r\n]+/g, ' ').trim();

function parsed(value, array = false) {
  try {
    const result = JSON.parse(value || (array ? '[]' : '{}'));
    if (array) return Array.isArray(result) ? result.filter(item => item && typeof item === 'object' && !Array.isArray(item)) : [];
    return result && typeof result === 'object' && !Array.isArray(result) ? result : {};
  } catch { return array ? [] : {}; }
}

export function orderDetails(order) {
  const items = parsed(order.itemsJson, true);
  const address = parsed(order.addressJson);
  const deliveryAddress = [address.streetAddress, address.cityTown ?? address.town, address.lga ?? address.localGovernment, address.state ?? address.stateCode].filter(Boolean).map(clean).join(', ');
  const amount = Number.isSafeInteger(order.totalKobo) && order.totalKobo >= 0
    ? `₦${(order.totalKobo / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`
    : 'See the saved order in Admin';
  return { items, address, deliveryAddress, amount };
}

function itemDetails(item) {
  const variant = clean(item.variant);
  const name = clean(item.name) || 'Product';
  const packs = Number.isInteger(item.packQuantity) && item.packQuantity > 0 ? item.packQuantity : null;
  const quantity = Number.isInteger(item.quantity) && item.quantity > 0 ? item.quantity : 1;
  if (packs !== null) {
    const sachets = variant.match(/^(\d+) sachets?$/i);
    const label = sachets && Number(sachets[1]) === packs
      ? `${packs} ${packs === 1 ? 'sachet' : 'sachets'}`
      : `${packs} ${packs === 1 ? 'pack' : 'packs'}${sachets ? ` (${variant})` : ''}`;
    const product = item.slug === 'anagen' ? 'Anagen Hair Reviver' : name;
    return [`Product: ${product}`, `Quantity: ${label}`];
  }
  const product = variant && variant !== 'Standard' && !name.includes(variant) ? `${name} (${variant})` : name;
  return [`Product: ${product}`, `Quantity: ${quantity}`];
}

export function buildDispatchSummary(order) {
  const { items, address, deliveryAddress, amount } = orderDetails(order);
  const payment = order.paymentStatus === 'paid' ? 'paid' : order.paymentMethod === 'cash_on_delivery' ? 'pay on delivery' : order.paymentStatus || 'see Admin';
  return [
    `Customer: ${clean(order.customerName) || 'Not provided'}`,
    `Amount (${clean(payment)}): ${amount}`,
    `Delivery phone: ${clean(order.customerPhone) || 'Not provided'}`,
    `WhatsApp no: ${clean(order.whatsappPhone || address.whatsappPhone) || 'Not provided'}`,
    '',
    ...(items.length ? items.flatMap(itemDetails) : ['Product and quantity: See the saved order in Admin']),
    '',
    `Delivery address: ${deliveryAddress || 'See the saved order in Admin'}`,
    `Delivery estimate: ${clean(order.estimatedDelivery) || 'See the saved order in Admin'}`,
  ].join('\n');
}

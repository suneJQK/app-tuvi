// Giờ Tý: 23:00–00:59, Sửu: 01:00–02:59 … Hợi: 21:00–22:59.
// Dùng giờ địa phương của thiết bị xem, không dùng múi giờ nơi sinh.
export function currentHourBranch(now = new Date()) {
  return Math.floor(((now.getHours() + 1) % 24) / 2) + 1;
}

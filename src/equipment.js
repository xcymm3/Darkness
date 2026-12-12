// One local coordinate system for inventory art, the held prop and its trail.
export const EQUIPMENT = {
  sword: { size: [48, 16], pivot: [9, 8], tip: 37 },
  axe: { size: [48, 28], pivot: [9, 14], tip: 31 },
};

export function weaponPoint(pose, id, distance = EQUIPMENT[id].tip) {
  const angle = pose.angle * Math.PI / 180;
  return [pose.grip[0] + distance * Math.cos(angle), pose.grip[1] + distance * Math.sin(angle)];
}

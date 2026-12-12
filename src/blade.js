// Local pixel coordinates shared by the character rig and the trail.
export const BLADE = { size: [48, 16], pivot: [9, 8], tip: 37 };

export function weaponPoint(pose, distance = BLADE.tip) {
  const angle = pose.angle * Math.PI / 180;
  return [pose.grip[0] + distance * Math.cos(angle), pose.grip[1] + distance * Math.sin(angle)];
}

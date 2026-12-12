// Local pixel coordinates shared by the character rig and the trail.
export const BLADE = { size: [48, 16], pivot: [9, 8], tip: 37 };

export function weaponPoint(pose, distance = BLADE.tip) {
  const angle = pose.angle * Math.PI / 180;
  return [pose.grip[0] + distance * Math.cos(angle), pose.grip[1] + distance * Math.sin(angle)];
}

// The ruby is 32 game units from the grip on the horizontal source sprite.
export const STAFF = { size: [67, 17.25], pivot: [29, 8.85], tip: 32 };

export function staffOrigin(player, direction, rig) {
  if (!rig) return { x: player.x, y: player.y - 32 };
  const pose = rig.directions[direction].attack[rig.impactFrame];
  const [x, y] = weaponPoint(pose, STAFF.tip);
  return { x: player.x + x - rig.anchor[0], y: player.y + y - rig.anchor[1] };
}

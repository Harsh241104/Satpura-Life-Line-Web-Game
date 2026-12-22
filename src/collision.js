import { Box3, Ray } from 'three'
import { V, clamp } from './model.js'

const Y = V(0, 1, 0)
const radius = 0.31
// Each obstacle has one box shared by player movement, camera, bullets and grenades.
// Test rays in local space so the diagonal wreck doesn't block an empty lane.
export function buildCover(blocks) {
  const shapes = blocks.map((b) => {
    const origin = V(b.x, 0, b.z)
    const box = new Box3(V(-b.w, b.bottom, -b.d), V(b.w, b.h, b.d))
    const footprint = box.clone().expandByVector(V(radius - 1e-6, 0, radius - 1e-6))
    return { ...b, box, origin, footprint, grenade: box.clone().expandByScalar(0.08) }
  })
  const localRay = new Ray(),
    intersection = V(),
    normal = V()
  function trace(ray, limit = 100, bounce = null) {
    for (const s of shapes) {
      const box = bounce ? s.grenade : s.box
      localRay.copy(ray)
      localRay.origin.sub(s.origin)
      if (s.angle) {
        localRay.origin.applyAxisAngle(Y, -s.angle)
        localRay.direction.applyAxisAngle(Y, -s.angle)
      }
      if (!localRay.intersectBox(box, intersection)) continue
      const d = box.containsPoint(localRay.origin) ? 0 : localRay.origin.distanceTo(intersection)
      if (d >= limit) continue
      limit = d
      if (bounce) {
        const face = box.getCenter(normal)
        let axis = 'x',
          min = Infinity
        for (const k of ['x', 'y', 'z']) {
          const delta = Math.min(
            Math.abs(intersection[k] - box.min[k]),
            Math.abs(intersection[k] - box.max[k]),
          )
          if (delta < min) {
            min = delta
            axis = k
          }
        }
        const sign = Math.sign(intersection[axis] - face[axis])
        bounce.set(0, 0, 0)
        bounce[axis] = sign
        bounce.applyAxisAngle(Y, s.angle)
      }
    }
    return limit
  }
  const segment = new Ray()
  function clip(start, end, bounce = null) {
    segment.origin.copy(start)
    segment.direction.subVectors(end, start)
    const length = segment.direction.length()
    if (length < 1e-6) return false
    segment.direction.divideScalar(length)
    let dist = trace(segment, length, bounce)
    if (segment.direction.y < 0) {
      const floor = ((bounce ? 0.1 : 0.012) - start.y) / segment.direction.y
      if (floor >= 0 && floor < dist) {
        dist = floor
        bounce?.set(0, 1, 0)
      }
    }
    if (dist >= length - 1e-5) return false
    segment.at(Math.max(0, dist - 0.004), end)
    return true
  }
  const test = V()
  function clearLine(start, end) {
    return !clip(start, test.copy(end))
  }
  // Measure the entire crossing from both ends. Don't start a vault if the
  // landing is inside cover or a taller obstacle would deflect the dash.
  function planVault(start, dir, length) {
    const end = start.clone().addScaledVector(dir, length)
    if (Math.abs(end.x) > 7.42 || end.z < -20.6 || end.z > 17) return null
    let enter = length,
      exit = 0
    for (const s of shapes) {
      if (s.bottom > 1.83) continue
      localRay.origin.copy(start).sub(s.origin).applyAxisAngle(Y, -s.angle)
      localRay.origin.y = 0.4
      localRay.direction.copy(dir).applyAxisAngle(Y, -s.angle)
      // Ignore contact when travelling away from a surface or along its face.
      const bounds = s.footprint
      if (!localRay.intersectBox(bounds, intersection)) continue
      const near = intersection.distanceTo(localRay.origin)
      if (near >= length || !bounds.containsPoint(localRay.at(near + 0.0001, test))) continue
      if (s.h >= 1.3) return null
      localRay.origin.addScaledVector(localRay.direction, length)
      if (bounds.containsPoint(localRay.origin)) return null
      localRay.direction.negate()
      if (!localRay.intersectBox(bounds, intersection)) return null
      enter = Math.min(enter, near)
      exit = Math.max(exit, length - intersection.distanceTo(localRay.origin))
    }
    return exit > enter ? { enter, exit, start: start.clone() } : null
  }
  const local = V(),
    old = V()
  function moveBody(p, step) {
    // Subdivide long movement, including lunges, so thin poles cannot be skipped.
    const n = Math.max(1, Math.ceil(step.length() / 0.2))
    for (let i = 0; i < n; i++) {
      old.copy(p)
      p.addScaledVector(step, 1 / n)
      for (const s of shapes) {
        if (s.bottom > 1.83) continue
        local.copy(p).sub(s.origin)
        if (s.angle) local.applyAxisAngle(Y, -s.angle)
        const dx = s.w + radius - Math.abs(local.x),
          dz = s.d + radius - Math.abs(local.z)
        if (dx <= 0 || dz <= 0) continue
        const axis = dx < dz ? 'x' : 'z'
        local[axis] = (axis === 'x' ? s.w : s.d) + radius
        const prev = test.copy(old).sub(s.origin)
        if (s.angle) prev.applyAxisAngle(Y, -s.angle)
        local[axis] *= Math.sign(prev[axis]) || 1
        if (s.angle) local.applyAxisAngle(Y, s.angle)
        p.copy(local.add(s.origin))
      }
      const outside = Math.abs(p.x) > 7.42
      p.x = clamp(p.x, -7.42, 7.42)
      p.z = clamp(p.z, -20.6, 17)
      // The rotated truck creates a tapered gap at the guardrail. Clamping
      // a slide back to the road can otherwise push the player into its hull.
      if (outside)
        for (const s of shapes) {
          if (!s.angle || s.bottom > 1.83) continue
          local.copy(p).sub(s.origin).applyAxisAngle(Y, -s.angle)
          if (Math.abs(local.x) < s.w + radius - 1e-6 && Math.abs(local.z) < s.d + radius - 1e-6) p.copy(old)
        }
    }
  }
  return { trace, clearLine, moveBody, clip, planVault }
}

export const GEARS = { '-1': -3.55, 0: 0, 1: 3.65, 2: 2.25, 3: 1.62, 4: 1.23, 5: 1.0, 6: 0.82 };
export const FINAL_DRIVE = 3.15;
export const WHEEL_CIRCUMFERENCE = 2.05;
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class ManualCar {
  constructor() { this.reset(); }
  reset() {
    this.speed = 0; this.rpm = 850; this.gear = 0; this.engineOn = true;
    this.throttle = 0; this.brake = 0; this.steer = 0; this.x = 6.35;
    this.clutch = 0; this.clutchTarget = 0; this.manualClutch = null;
    this.distance = 0; this.elapsed = 0; this.stallTimer = 0; this.shiftCooldown = 0;
    this.acceleration = 0; this.collisionCooldown = 0; this.offroad = false;
  }
  get engagement() { return 1 - smoothstep(.25, .82, this.clutch); }
  get kmh() { return Math.abs(this.speed) * 3.6; }
  get wheelRPM() { return this.gear ? Math.abs(this.speed) / WHEEL_CIRCUMFERENCE * Math.abs(GEARS[this.gear]) * FINAL_DRIVE * 60 : 0; }
  setClutch(value) { this.manualClutch = clamp(value, 0, 1); this.clutchTarget = this.manualClutch; }
  shift(direction) {
    const next = direction > 0 ? (this.gear === -1 ? 0 : Math.min(6, this.gear + 1)) : (this.gear === 0 ? -1 : Math.max(-1, this.gear - 1));
    return this.selectGear(next);
  }
  selectGear(next) {
    if (this.shiftCooldown > 0 || next === this.gear) return { ok: false, message: '' };
    if (this.clutchTarget < .65 && this.clutch < .65) return { ok: false, message: 'CLUTCH IN TO SHIFT • Hold Shift or drag the clutch pedal.', type: 'warning' };
    if (next === -1 && this.speed > 1.5) return { ok: false, message: 'STOP THE CAR BEFORE SELECTING REVERSE.', type: 'warning' };
    if (next > 0 && this.speed < -1) return { ok: false, message: 'STOP THE CAR BEFORE SELECTING A FORWARD GEAR.', type: 'warning' };
    const old = this.gear; this.gear = next; this.shiftCooldown = .28;
    if (old !== 0 && next !== 0 && this.clutchTarget < .75) this.rpm = Math.max(750, this.rpm - 450);
    return { ok: true, message: next === 0 ? 'NEUTRAL SELECTED' : next === -1 ? 'REVERSE SELECTED' : `${['', '1ST', '2ND', '3RD', '4TH', '5TH', '6TH'][next]} GEAR SELECTED`, type: 'shift' };
  }
  restart() {
    if (this.engineOn) return { ok: true, message: 'ENGINE IS ALREADY RUNNING.' };
    this.engineOn = true; this.rpm = 850; this.stallTimer = 0;
    return { ok: true, message: 'ENGINE RESTARTED • Find the bite point.', type: 'restart' };
  }
  collision() {
    if (this.collisionCooldown > 0) return false;
    this.speed *= .42; this.rpm = Math.max(850, this.rpm * .75); this.collisionCooldown = 2;
    return true;
  }
  update(dt, input = {}) {
    dt = Math.min(dt, .05); this.elapsed += dt; this.shiftCooldown = Math.max(0, this.shiftCooldown - dt); this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    if (input.clutchHeld) this.clutchTarget = 1;
    else if (input.clutchAdjust) { this.manualClutch = clamp((this.manualClutch ?? 0) + input.clutchAdjust * dt, 0, 1); this.clutchTarget = this.manualClutch; }
    else this.clutchTarget = this.manualClutch ?? 0;
    this.clutch = lerp(this.clutch, this.clutchTarget, 1 - Math.exp(-dt * 11));
    const transfer = this.engagement;
    this.throttle = lerp(this.throttle, input.throttle ? 1 : 0, 1 - Math.exp(-dt * (input.throttle ? 8 : 13)));
    this.brake = lerp(this.brake, input.brake ? 1 : 0, 1 - Math.exp(-dt * 12));
    this.steer = lerp(this.steer, (input.right ? 1 : 0) - (input.left ? 1 : 0), 1 - Math.exp(-dt * 5));
    const oldSpeed = this.speed;
    let acceleration = 0;
    if (this.engineOn) {
      if (this.gear === 0 || transfer < .055) {
        const target = 850 + this.throttle * 6600;
        this.rpm = lerp(this.rpm, target, 1 - Math.exp(-dt * (this.throttle > .15 ? 7 : 5)));
      } else {
        const wheelRPM = this.wheelRPM;
        let target;
        if (Math.abs(this.speed) < .7) target = 850 + this.throttle * 2950 - transfer * (1 - this.throttle) * 760;
        else target = wheelRPM + this.throttle * (1 - transfer) * 2400 + (transfer < .9 ? this.throttle * 450 : 0);
        target = Math.max(120, Math.min(7650, target));
        this.rpm = lerp(this.rpm, target, 1 - Math.exp(-dt * (Math.abs(this.speed) < .7 ? 4 : 3 + transfer * 8)));
        if (this.rpm < 650 && transfer > .72 && (Math.abs(this.speed) < 2.5 || this.throttle < .08)) this.stallTimer += dt;
        else this.stallTimer = Math.max(0, this.stallTimer - dt * 2);
        if (this.stallTimer > .72) { this.engineOn = false; this.stallTimer = 0; }
        if (this.gear !== 0 && this.engineOn) {
          const torque = 310 * (.5 + .5 * Math.sin(Math.min(1, this.rpm / 6500) * Math.PI * .8));
          const force = torque * this.throttle * Math.abs(GEARS[this.gear]) * FINAL_DRIVE * transfer / .34;
          const direction = this.gear < 0 ? -1 : 1;
          acceleration += force / 1650 * direction;
          if (Math.abs(this.speed) > .3) acceleration -= Math.sign(this.speed) * .3 * transfer * (1 - this.throttle) * Math.abs(GEARS[this.gear]);
        }
      }
    } else this.rpm = lerp(this.rpm, 0, 1 - Math.exp(-dt * 5));
    if (this.gear !== 0 && this.engineOn && transfer > .7 && Math.abs(this.speed) > .3 && this.throttle < .05 && this.rpm < 1000) acceleration -= Math.sign(this.speed) * .35;
    if (Math.abs(this.speed) > .05) acceleration -= Math.sign(this.speed) * (.11 + .0008 * this.speed * this.speed);
    if (this.brake > .02 && Math.abs(this.speed) > .05) acceleration -= Math.sign(this.speed) * 8.5 * this.brake;
    if (input.handbrake && Math.abs(this.speed) > .05) acceleration -= Math.sign(this.speed) * 13;
    if (this.offroad) acceleration -= Math.sign(this.speed) * 2.5;
    this.speed += acceleration * dt;
    if (Math.abs(this.speed) < .09 && this.throttle < .06) this.speed = 0;
    if (oldSpeed * this.speed < 0 && this.brake > .1) this.speed = 0;
    this.speed = clamp(this.speed, -9, 95);
    if (this.gear > 0 && this.speed < 0 && this.throttle > .1) this.speed = 0;
    if (this.gear < 0 && this.speed > 0 && this.throttle > .1) this.speed = 0;
    if (this.rpm >= 7550 && this.throttle > .7) this.rpm = 7350 + Math.sin(this.elapsed * 36) * 150;
    this.rpm = Math.max(0, this.rpm);
    this.x += this.steer * Math.min(Math.abs(this.speed) * .13, 6.3) * (this.speed < 0 ? -1 : 1) * dt;
    this.x = clamp(this.x, -14.8, 14.8);
    this.offroad = Math.abs(this.x) > 13.1;
    this.distance += Math.abs(this.speed) * dt / 1000;
    this.acceleration = (this.speed - oldSpeed) / Math.max(.001, dt);
  }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { ManualCar } from '../src/physics.js';

const step = (car, seconds, input = {}) => { for (let i = 0; i < seconds * 60; i++) car.update(1 / 60, input); };

test('starts in neutral with a running engine', () => {
  const car = new ManualCar();
  assert.equal(car.gear, 0); assert.equal(car.engineOn, true); assert.equal(car.rpm, 850); assert.equal(car.speed, 0);
});

test('requires the clutch to change gear', () => {
  const car = new ManualCar();
  assert.equal(car.selectGear(1).ok, false); assert.equal(car.gear, 0);
  car.setClutch(1); assert.equal(car.selectGear(1).ok, true); assert.equal(car.gear, 1);
});

test('neutral throttle revs the engine without moving the car', () => {
  const car = new ManualCar(); step(car, 1, { throttle: true });
  assert.ok(car.rpm > 5000); assert.equal(car.speed, 0);
});

test('clutch release with throttle moves the car', () => {
  const car = new ManualCar(); car.setClutch(1); car.selectGear(1); car.setClutch(0);
  step(car, 3, { throttle: true });
  assert.ok(car.kmh > 30); assert.equal(car.engineOn, true); assert.ok(car.distance > 0);
});

test('releasing the clutch without throttle stalls at rest', () => {
  const car = new ManualCar(); car.setClutch(1); car.selectGear(1); car.setClutch(0);
  step(car, 3); assert.equal(car.engineOn, false); assert.ok(car.rpm < 100);
  car.restart(); assert.equal(car.engineOn, true); assert.equal(car.rpm, 850);
});

test('clutch has a progressive bite point', () => {
  const car = new ManualCar(); car.clutch = 0; assert.equal(car.engagement, 1);
  car.clutch = 1; assert.equal(car.engagement, 0); car.clutch = .55; assert.ok(car.engagement > .4 && car.engagement < .6);
});

test('brakes reduce speed and reverse is available from neutral', () => {
  const car = new ManualCar(); car.speed = 20; step(car, 1, { brake: true }); assert.ok(car.speed < 15);
  car.reset(); car.setClutch(1); car.shift(-1); assert.equal(car.gear, -1); car.setClutch(0); step(car, 2, { throttle: true }); assert.ok(car.speed < 0);
});

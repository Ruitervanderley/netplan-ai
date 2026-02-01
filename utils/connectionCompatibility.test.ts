import { describe, it, expect } from 'vitest';
import { canConnect } from './connectionCompatibility';
import { DeviceType, Node } from '../types';

const node = (id: string, type: DeviceType): Node => ({
  id,
  type,
  x: 0,
  y: 0,
  rotation: 0,
  label: id,
  config: {}
});

describe('connectionCompatibility', () => {
  it('allows analog camera only with DVR', () => {
    const cam = node('cam', DeviceType.CAMERA_ANALOG);
    const dvr = node('dvr', DeviceType.DVR);
    const check = canConnect(cam, dvr);
    expect(check.allowed).toBe(true);
    expect(check.suggestedType).toBe('coax');
  });

  it('rejects analog camera with NVR', () => {
    const cam = node('cam', DeviceType.CAMERA_ANALOG);
    const nvr = node('nvr', DeviceType.NVR);
    const check = canConnect(cam, nvr);
    expect(check.allowed).toBe(false);
    expect(check.suggestedType).toBe('coax');
  });

  it('rejects IP camera with DVR', () => {
    const cam = node('cam', DeviceType.CAMERA_DOME);
    const dvr = node('dvr', DeviceType.DVR);
    const check = canConnect(cam, dvr);
    expect(check.allowed).toBe(false);
    expect(check.suggestedType).toBe('ethernet');
  });

  it('rejects workstation to DVR', () => {
    const ws = node('ws', DeviceType.WORKSTATION);
    const dvr = node('dvr', DeviceType.DVR);
    const check = canConnect(ws, dvr);
    expect(check.allowed).toBe(false);
  });

  it('rejects rack direct connection', () => {
    const rack = node('rack', DeviceType.RACK);
    const sw = node('sw', DeviceType.SWITCH);
    const check = canConnect(rack, sw);
    expect(check.allowed).toBe(false);
  });

  it('allows switch to router', () => {
    const sw = node('sw', DeviceType.SWITCH);
    const rt = node('rt', DeviceType.ROUTER);
    const check = canConnect(sw, rt);
    expect(check.allowed).toBe(true);
    expect(check.suggestedType).toBe('ethernet');
  });
});

import { clampToViewport } from '@/content/geometry';
import { cameraAllowedByPolicy, cameraErrorStatus } from '@/ui/camera';
import { parseTryonHash, tryonHash, type GarmentSelection } from '@/shared/messages';

describe('clampToViewport', () => {
  const size = { width: 380, height: 560 };
  const vp = { width: 1280, height: 800 };
  it('içerideki konumu değiştirmez', () => {
    expect(clampToViewport({ x: 100, y: 100 }, size, vp)).toEqual({ x: 100, y: 100 });
  });
  it('taşan konumu kenara çeker', () => {
    expect(clampToViewport({ x: -50, y: 2000 }, size, vp)).toEqual({ x: 8, y: 232 });
    expect(clampToViewport({ x: 5000, y: -10 }, size, vp)).toEqual({ x: 892, y: 8 });
  });
  it('pencere ekrandan büyükse sol üstte kalır', () => {
    expect(clampToViewport({ x: 300, y: 300 }, size, { width: 300, height: 400 })).toEqual({
      x: 8,
      y: 8,
    });
  });
});

describe('cameraErrorStatus', () => {
  const err = (name: string, message = '') => new DOMException(message, name);
  it.each([
    [err('NotAllowedError', 'Permission denied'), 'prompt', 'needs-permission'],
    [err('NotAllowedError', 'Permission denied'), 'denied', 'denied'],
    [
      err('NotAllowedError', 'Permissions policy violation: camera is not allowed'),
      'prompt',
      'blocked',
    ],
    [err('NotFoundError'), 'granted', 'notfound'],
    [err('OverconstrainedError'), 'granted', 'notfound'],
    [err('NotReadableError', 'Could not start video source'), 'granted', 'busy'],
    [new Error('boom'), 'granted', 'error'],
  ] as const)('%s / %s → %s', (e, perm, expected) => {
    expect(cameraErrorStatus(e, perm)).toBe(expected);
  });
});

describe('tryonHash', () => {
  const sel: GarmentSelection = {
    imageUrl: 'https://cdn.x.com/a b.jpg?w=1&h=2',
    title: 'Kapüşonlu Sweatshirt & "Özel"',
    category: 'top',
    pageUrl: 'https://shop.com/p?id=1#x',
  };
  it('gidiş-dönüş', () => {
    expect(parseTryonHash(tryonHash('abc', sel))).toEqual({ sid: 'abc', selection: sel });
  });
  it('bozuk hash', () => {
    expect(parseTryonHash('#sid=x&sel=%7Bbozuk')).toEqual({ sid: 'x', selection: null });
    expect(parseTryonHash('')).toEqual({ sid: '', selection: null });
  });
});

describe('cameraAllowedByPolicy', () => {
  const docWith = (fp: unknown) => ({ featurePolicy: fp }) as unknown as Document;
  it('featurePolicy kamerayı yasaklıyorsa false', () => {
    expect(cameraAllowedByPolicy(docWith({ allowsFeature: () => false }))).toBe(false);
  });
  it('izin veriyorsa ya da API yoksa true', () => {
    expect(cameraAllowedByPolicy(docWith({ allowsFeature: () => true }))).toBe(true);
    expect(cameraAllowedByPolicy(docWith(undefined))).toBe(true);
  });
});

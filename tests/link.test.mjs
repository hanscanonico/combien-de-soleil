import test from 'node:test'; import assert from 'node:assert/strict'; import { pack, unpack } from '../public/lien.mjs';

const place = { x: 627130, y: 6239180 }, study = { leaves: 'hiver', spots: [{ sort: 'sol', x: 45.126, y: -22.004, name: 'Terrasse' }, { sort: 'fenetre', x: 1.5, y: 2, up: 4.25, facing: 172.4, name: 'Le banc, là-bas ; 50 %' }], blocks: [{ x: 1, y: 2, wide: 10, deep: 8, high: 5.5, roof: 'pente', rise: 2.5, turn: 30 }, { x: 5, y: 5, wide: 4, deep: 4, high: 3, roof: 'plat', rise: 2.5, turn: 0 }], touches: [{ x: -3, y: 4, reach: 5 }] };
test('a study comes back whole from its link', () => {
  const back = unpack(pack(place, study)); assert.deepEqual([back.x, back.y, back.leaves], [627130, 6239180, 'hiver']); assert.deepEqual(back.spots, [{ sort: 'sol', x: 45.13, y: -22, name: 'Terrasse' }, { sort: 'fenetre', x: 1.5, y: 2, up: 4.25, facing: 172.4, name: 'Le banc, là-bas ; 50 %' }]); assert.deepEqual(back.blocks, study.blocks); assert.deepEqual(back.touches, study.touches);
  assert.equal(pack(place, back), pack(place, study)); assert.equal(pack(place), '#627130,6239180');
});
test('a link cut or tampered with never breaks the page', () => {
  assert.equal(unpack('#usages'), null); assert.equal(unpack(''), null); assert.equal(unpack('#1,2'), null); const full = pack(place, study); for (let i = 0; i <= full.length; i++) assert.doesNotThrow(() => unpack(full.slice(0, i)));
  const odd = unpack('#627130,6239180;ps,NaN,2,a;ps,9999,2,b;pz,1,2,c;pf,1,2;b1,2,3;b0,0,1e9,-5,Infinity,2,0;b0,0,1e9,-5,99,2,720;o1,1,999;f<b>;ps,1,1,%E0%A4%A;ps,1,2,' + 'x'.repeat(500)); assert.equal(odd.leaves, 'toujours'); assert.deepEqual(odd.spots.map(s => s.name.length), [0, 40]); assert.deepEqual(odd.blocks, [{ x: 0, y: 0, wide: 50, deep: 2, high: 30, roof: 'pente', rise: 2, turn: 179 }]); assert.equal(odd.touches[0].reach, 15);
  assert.equal(unpack('#627130,6239180' + ';ps,1,1,a'.repeat(5000)).spots.length, 6);
});
test('a link can say what to open first, and only what exists', () => {
  assert.equal(unpack('#627130,6239180;vavril').view, 'avril'); assert.equal(unpack('#627130,6239180;ps,1,1,a;vprojet').view, 'projet'); assert.equal(unpack('#627130,6239180;vconstructor').view, undefined); assert.equal(pack({ x: 627130, y: 6239180 }, unpack('#627130,6239180;vavril')), '#627130,6239180');
});

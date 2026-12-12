import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeStatic } from './optimize.js';

const mat = (color, roughness = .5, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const box = (w, h, d, material, x = 0, y = 0, z = 0, radius = 0) => {
  const mesh = new THREE.Mesh(radius ? new RoundedBoxGeometry(w, h, d, 3, radius) : new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
};
function beam(a, b, radius, material) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), delta = end.clone().sub(start);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 8), material);
  mesh.position.copy(start.add(end).multiplyScalar(.5)); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); mesh.castShadow = true; return mesh;
}
function quad(points, material) {
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
function loft(rings, material) {
  const positions = [], indices = [], n = rings[0].length;
  rings.forEach(ring => ring.forEach(p => positions.push(...p)));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i*n+j,b=a+1,c=(i+1)*n+j,d=c+1; indices.push(a,c,b,b,c,d); }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3)); geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry,material); mesh.castShadow=true; mesh.receiveShadow=true; return mesh;
}
function canvasTexture(draw, width = 256, height = 128) {
  const canvas = document.createElement('canvas'); canvas.width=width; canvas.height=height; draw(canvas.getContext('2d'),width,height); const texture = new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; return texture;
}
function labelTexture(text, background = '#111b1e', color = '#e8e9dc', width = 256, height = 80) {
  return canvasTexture((ctx,w,h)=>{ctx.fillStyle=background;ctx.fillRect(0,0,w,h);ctx.strokeStyle='#778078';ctx.lineWidth=3;ctx.strokeRect(3,3,w-6,h-6);ctx.fillStyle=color;ctx.font=`700 ${Math.min(h*.53,w/(text.length*.68))}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,w/2,h/2+2);},width,height);
}
function badgeTexture() {
  return canvasTexture((ctx,w,h)=>{ctx.clearRect(0,0,w,h);ctx.fillStyle='#11191d';ctx.beginPath();ctx.arc(w/2,h/2,h*.46,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#bbc3c0';ctx.lineWidth=4;ctx.stroke();ctx.fillStyle='#e6e9e2';ctx.font=`700 ${h*.16}px Arial`;ctx.textAlign='center';ctx.fillText('B M W',w/2,h*.29);const r=h*.23,cx=w/2,cy=h*.55;for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#f3f3e8':'#4d9ed4';ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,r,i*Math.PI/2,(i+1)*Math.PI/2);ctx.closePath();ctx.fill();}ctx.strokeStyle='#cbd3ca';ctx.lineWidth=2;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();},128,128);
}
function glowTexture(color) { return canvasTexture((ctx,w,h)=>{const gradient=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);gradient.addColorStop(0,color);gradient.addColorStop(.2,color+'aa');gradient.addColorStop(1,color+'00');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);},64,64); }

export const PAINTS = [
  { name:'Isle of Man Green', color:'#245d4e', swatch:'#24574b' },
  { name:'Brooklyn Grey', color:'#8d9a9b', swatch:'#929d9e' },
  { name:'Portimao Blue', color:'#205e9c', swatch:'#2b70ab' },
  { name:'Black Sapphire', color:'#151c22', swatch:'#222b30' }
];

export function createCar({color = '#245d4e', detailed = true, traffic = false} = {}) {
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({color,metalness:.52,roughness:.28,clearcoat:1,clearcoatRoughness:.15,side:THREE.DoubleSide});
  const dark = mat('#11191c',.55,.35), rubber = mat('#111517',.92), chrome = mat('#b5bfc0',.23,.92), black = mat('#070d11',.55,.15), red = new THREE.MeshStandardMaterial({color:'#d91d29',emissive:'#ff1020',emissiveIntensity:.95,roughness:.28});
  const glass = new THREE.MeshPhysicalMaterial({color:'#152a32',metalness:.25,roughness:.12,transparent:true,opacity:.77,side:THREE.DoubleSide,clearcoat:1});
  const white = new THREE.MeshStandardMaterial({color:'#e6f6ff',emissive:'#a8dfff',emissiveIntensity:2.1,roughness:.2});
  const amber = new THREE.MeshStandardMaterial({color:'#ff8c3c',emissive:'#ff6529',emissiveIntensity:.7});
  const body = new THREE.Group(); group.add(body);
  const rings = [
    [-2.35,.81,.68,.36],[-2.12,.95,.82,.33],[-1.48,1.02,.94,.34],[-.8,1,.97,.34],[.65,1.02,.98,.34],[1.52,1.02,.93,.34],[2.15,.95,.84,.34],[2.34,.86,.73,.36]
  ].map(([z,w,h,b])=>[[-w*.86,b,z],[-w,.52,z],[-w,h-.12,z],[-w*.83,h,z],[0,h+.025,z],[w*.83,h,z],[w,h-.12,z],[w,.52,z],[w*.86,b,z]]);
  body.add(loft(rings,paint));
  body.add(box(1.8,.16,3.8,dark,0,.33,0,.07));
  body.add(box(1.75,.075,1.35,paint,0,.94,-1.55,.06));
  body.add(box(1.75,.075,.88,paint,0,.93,1.66,.06));
  const hood = box(1.55,.025,1.13,paint,0,.985,-1.55,.025); hood.rotation.x=-.045;body.add(hood);
  const trunk = box(1.55,.025,.72,paint,0,.975,1.67,.025);trunk.rotation.x=.045;body.add(trunk);
  for(const side of [-1,1]) {
    body.add(box(.11,.10,2.8,dark,side*1.01,.34,.05,.04));
    body.add(box(.07,.035,1.3,paint,side*1.01,.68,.03,.02));
    const crease=box(.025,.025,1.1,paint,side*.80,.987,-1.52,.01);crease.rotation.y=side*.07;body.add(crease);
    body.add(box(.05,.055,.22,chrome,side*1.025,.91,.43,.025));
    body.add(box(.025,.045,.18,dark,side*1.025,.90,.43,.02));
    body.add(box(.06,.12,.32,black,side*.98,.77,-.75,.025));
    const mirrorStem=beam([side*.92,1.09,-.7],[side*1.13,1.13,-.65],.035,dark);body.add(mirrorStem);
    body.add(box(.31,.14,.25,paint,side*1.16,1.16,-.65,.065));
    body.add(box(.20,.08,.025,chrome,side*1.17,1.16,-.51,.02));
    for(const z of [-1.46,1.46]) { const arch = new THREE.Mesh(new THREE.TorusGeometry(.435,.032,6,28,Math.PI),dark);arch.rotation.y=Math.PI/2;arch.position.set(side*1.02,.43,z);body.add(arch); }
  }
  body.add(quad([[-.82,1.01,-.95],[.82,1.01,-.95],[.72,1.58,-.37],[-.72,1.58,-.37]],glass));
  body.add(quad([[.82,1.01,1.35],[-.82,1.01,1.35],[-.72,1.58,.73],[.72,1.58,.73]],glass));
  for(const side of [-1,1]) {
    body.add(quad([[side*.87,1.02,-.84],[side*.74,1.57,-.34],[side*.74,1.57,.68],[side*.87,1.02,1.23]],glass));
    body.add(beam([side*.85,1.02,-.93],[side*.73,1.60,-.36],.045,paint));
    body.add(beam([side*.85,1.02,1.32],[side*.73,1.60,.72],.055,paint));
    body.add(beam([side*.86,1.02,-.84],[side*.86,1.02,1.23],.025,chrome));
    body.add(beam([side*.78,1.03,.23],[side*.74,1.59,.23],.026,dark));
    body.add(beam([side*.75,1.60,-.36],[side*.75,1.60,.73],.035,paint));
  }
  body.add(box(1.51,.09,1.15,paint,0,1.61,.19,.075));
  if(detailed) body.add(box(1.36,.025,.99,dark,0,1.665,.19,.04));
  body.add(box(1.75,.08,.20,dark,0,.98,2.12,.045));
  body.add(box(1.8,.20,.15,paint,0,.58,2.28,.055));
  body.add(box(1.69,.18,.17,dark,0,.35,2.30,.04));
  for(const side of [-1,1]) {
    body.add(box(.69,.16,.075,dark,side*.65,.84,2.29,.04));
    body.add(box(.61,.055,.085,red,side*.65,.865,2.34,.018));
    body.add(box(.09,.13,.08,red,side*.91,.82,2.30,.018));
    body.add(box(.43,.022,.035,red,side*.66,.79,2.35,.008));
    for(const offset of [.56,.79]) {const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.18,16),chrome);exhaust.rotation.x=Math.PI/2;exhaust.position.set(side*offset,.34,2.38);body.add(exhaust);const inside=new THREE.Mesh(new THREE.CylinderGeometry(.052,.052,.185,16),black);inside.rotation.x=Math.PI/2;inside.position.set(side*offset,.34,2.40);body.add(inside);}
    body.add(box(.055,.13,.28,dark,side*.31,.29,2.28,.01));
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.61,.17),new THREE.MeshStandardMaterial({map:labelTexture('M3  COMP','#101a1c','#e9eade',256,72),roughness:.5}));plate.position.set(0,.59,2.39);body.add(plate);
  const rearBadge = new THREE.Mesh(new THREE.PlaneGeometry(.23,.075),new THREE.MeshStandardMaterial({map:labelTexture('M3','#111c1e','#c9d6d3',128,48),transparent:true,roughness:.5}));rearBadge.position.set(.62,.98,2.21);body.add(rearBadge);
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(.11,.11),new THREE.MeshStandardMaterial({map:badgeTexture(),transparent:true,roughness:.3,metalness:.25}));badge.position.set(0,.99,2.27);body.add(badge);
  const hoodBadge = badge.clone();hoodBadge.position.set(0,1.01,-1.94);hoodBadge.rotation.x=-Math.PI/2;body.add(hoodBadge);
  body.add(box(1.75,.20,.14,paint,0,.61,-2.30,.055));
  body.add(box(1.45,.16,.10,dark,0,.39,-2.37,.04));
  body.add(box(1.95,.055,.30,dark,0,.27,-2.33,.025));
  for(const side of [-1,1]) {
    body.add(box(.43,.40,.065,chrome,side*.27,.68,-2.39,.08));
    body.add(box(.36,.33,.075,dark,side*.27,.68,-2.43,.06));
    for(let j=0;j<5;j++) body.add(box(.018,.28,.02,chrome,side*.27+(j-2)*.062,.68,-2.48,.007));
    body.add(box(.56,.15,.08,dark,side*.72,.84,-2.28,.035));
    for(let j=0;j<2;j++) {const led=box(.17,.027,.025,white,side*.72+(j-.5)*.21,.855,-2.33,.008);led.rotation.z=side*.13;body.add(led);}
    body.add(box(.17,.11,.08,dark,side*.78,.48,-2.36,.025));
    body.add(box(.07,.025,.02,amber,side*.94,.73,-2.30,.01));
  }
  const frontPlate=new THREE.Mesh(new THREE.PlaneGeometry(.52,.14),new THREE.MeshStandardMaterial({map:labelTexture('APEX','#172125','#e6e8dd',256,72),roughness:.5}));frontPlate.position.set(0,.40,-2.44);frontPlate.rotation.y=Math.PI;body.add(frontPlate);
  if(detailed) {
    const glow = glowTexture('#ff2820');
    for(const side of [-1,1]) {const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:glow,transparent:true,opacity:.34,depthWrite:false,blending:THREE.AdditiveBlending}));sprite.position.set(side*.7,.85,2.4);sprite.scale.set(.85,.30,1);body.add(sprite);}
  }
  const wheels=[];
  for(const x of [-1.01,1.01]) for(const z of [-1.46,1.46]) {
    const wheel=new THREE.Group();wheel.position.set(x,.43,z);group.add(wheel);const spin=new THREE.Group();wheel.add(spin);wheels.push({wheel,spin,front:z<0});
    const side=Math.sign(x);
    const tire=new THREE.Mesh(new THREE.CylinderGeometry(.405,.405,.29,32),rubber);tire.rotation.z=Math.PI/2;spin.add(tire);tire.castShadow=true;
    const wall=new THREE.Mesh(new THREE.TorusGeometry(.34,.068,8,32),rubber);wall.rotation.y=Math.PI/2;wall.position.x=side*.145;spin.add(wall);
    const rim=new THREE.Mesh(new THREE.CylinderGeometry(.296,.296,.31,32),black);rim.rotation.z=Math.PI/2;spin.add(rim);
    const rimRing=new THREE.Mesh(new THREE.TorusGeometry(.285,.017,6,32),chrome);rimRing.rotation.y=Math.PI/2;rimRing.position.x=side*.165;spin.add(rimRing);
    const rotor=new THREE.Mesh(new THREE.CylinderGeometry(.235,.235,.018,24),mat('#737d7e',.5,.75));rotor.rotation.z=Math.PI/2;rotor.position.x=side*.15;spin.add(rotor);
    const caliper=box(.09,.18,.10,mat('#b93425',.38,.3),side*.17,.05,-.18,.025);spin.add(caliper);
    for(let j=0;j<10;j++) {const a=j*Math.PI/5;const spoke=box(.045,.038,.46,chrome,side*.18,Math.sin(a)*.135,Math.cos(a)*.135,.012);spoke.rotation.x=-a;spin.add(spoke);}
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,.045,16),dark);hub.rotation.z=Math.PI/2;hub.position.x=side*.19;spin.add(hub);
    const hubCap=new THREE.Mesh(new THREE.CircleGeometry(.045,20),new THREE.MeshStandardMaterial({map:badgeTexture(),transparent:true}));hubCap.position.x=side*.216;hubCap.rotation.y=side*Math.PI/2;spin.add(hubCap);
  }
  const interior = new THREE.Group(); group.add(interior); const leather=mat('#172023',.8), stitch=mat('#b75537',.7);
  interior.add(box(1.68,.24,.38,leather,0,1.01,-.73,.065));
  interior.add(box(1.6,.055,.07,dark,0,1.13,-.53,.015));
  interior.add(box(.25,.40,.88,dark,0,.64,.08,.06));
  interior.add(box(.18,.025,.22,chrome,0,.87,.03,.02));
  interior.add(beam([0,.86,.02],[0,1.02,-.06],.018,chrome));
  interior.add(box(.085,.065,.085,dark,0,1.03,-.06,.025));
  for(const side of [-1,1]) {interior.add(box(.52,.14,.65,leather,side*.45,.65,.35,.08));const seat=box(.51,.62,.14,leather,side*.45,.95,.72,.08);seat.rotation.x=-.15;interior.add(seat);interior.add(box(.28,.20,.13,leather,side*.45,1.30,.77,.06));for(const offset of [-.22,.22]) interior.add(box(.018,.38,.025,stitch,side*.45+offset,1.03,.64,.008));}
  const steering=new THREE.Group();steering.position.set(-.43,1.14,-.44);steering.rotation.x=-.2;interior.add(steering);
  const wheelRing=new THREE.Mesh(new THREE.TorusGeometry(.225,.022,8,36),leather);steering.add(wheelRing);steering.add(box(.15,.07,.08,dark,0,0,0,.025));steering.add(box(.055,.18,.045,dark,0,-.10,0,.01));steering.add(box(.18,.045,.045,dark,-.10,.015,0,.01));steering.add(box(.18,.045,.045,dark,.10,.015,0,.01));
  const steeringBadge=new THREE.Mesh(new THREE.CircleGeometry(.038,24),new THREE.MeshStandardMaterial({map:badgeTexture(),transparent:true}));steeringBadge.position.z=.045;steering.add(steeringBadge);
  if(detailed) {
    const dashTexture=canvasTexture((ctx,w,h)=>{ctx.fillStyle='#0b151a';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#ff8652';ctx.lineWidth=4;ctx.beginPath();ctx.arc(w*.29,h*.67,h*.42,Math.PI,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(w*.72,h*.67,h*.42,Math.PI,Math.PI*2);ctx.stroke();ctx.fillStyle='#f3e9d8';ctx.font='700 36px Arial';ctx.textAlign='center';ctx.fillText('0',w/2,h*.76);ctx.fillStyle='#8eac9f';ctx.font='14px Arial';ctx.fillText('M  /  1',w/2,h*.25);},256,128);
    const display=new THREE.Mesh(new THREE.PlaneGeometry(.47,.20),new THREE.MeshBasicMaterial({map:dashTexture}));display.position.set(-.43,1.09,-.53);interior.add(display);
    const screenTexture=canvasTexture((ctx,w,h)=>{ctx.fillStyle='#15282b';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#a3b7a0';ctx.lineWidth=3;for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(i*50,0);ctx.lineTo(i*50+40,h);ctx.stroke();}ctx.strokeStyle='#ff8652';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(w*.45,h);ctx.bezierCurveTo(w*.75,h*.6,w*.2,h*.4,w*.62,0);ctx.stroke();ctx.fillStyle='#f3e9d8';ctx.font='700 15px Arial';ctx.fillText('COASTAL HIGHWAY',12,20);},256,160);
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(.33,.20),new THREE.MeshBasicMaterial({map:screenTexture}));screen.position.set(.13,1.10,-.53);interior.add(screen);
    interior.add(box(.29,.08,.045,dark,0,1.50,-.18,.025));const mirror=new THREE.Mesh(new THREE.PlaneGeometry(.25,.055),mat('#7b979a',.1,.8));mirror.position.set(0,1.50,-.154);interior.add(mirror);
  }
  const shadowTexture=canvasTexture((ctx,w,h)=>{const g=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);g.addColorStop(0,'rgba(0,0,0,.8)');g.addColorStop(.45,'rgba(0,0,0,.48)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);},128,128);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(3.5,6.2),new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.026;group.add(shadow);
  mergeStatic(body); mergeStatic(interior,[steering]); for(const w of wheels) mergeStatic(w.spin);
  return {group,body,paint,glass,wheels,steering,interior,shadow,red,traffic};
}

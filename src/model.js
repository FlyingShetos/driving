import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export async function loadCompetitionModel() {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const modelUrl = new URL(`${import.meta.env.BASE_URL}models/bmw-competition.glb`, window.location.href);
  const gltf = await loader.loadAsync(modelUrl.href);
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model), size = bounds.getSize(new THREE.Vector3()), center = bounds.getCenter(new THREE.Vector3());
  const scale = 4.78 / Math.max(size.z, size.x);
  const wrapper = new THREE.Group(); wrapper.rotation.y = Math.PI;
  model.position.x -= center.x; model.position.z -= center.z; model.position.y -= bounds.min.y;
  model.scale.setScalar(scale); model.position.multiplyScalar(scale); wrapper.add(model);
  const paintMaterials = [], glassMaterials = [], interiorMeshes = [];
  model.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = true; object.receiveShadow = true;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      const name = material.name || '';
      if (name.includes('zx1')) {
        material.color.set('#245d4e'); material.metalness = .48; material.roughness = .26; material.envMapIntensity = 1.1;
        if (name.includes('zx1') && !paintMaterials.includes(material)) paintMaterials.push(material);
      }
      if (name.includes('windows1')) { material.opacity = .72; material.transparent = true; material.depthWrite = false; material.roughness = .13; material.metalness = .15; glassMaterials.push(material); }
      if (name.includes('redlight1')) { material.color.set('#d91d29'); material.emissive.set('#ff1020'); material.emissiveIntensity = .8; }
      if (name.includes('chrome51')) { material.color.set('#a8b4ae'); material.metalness = .8; material.roughness = .22; }
      if (name.includes('pillars1') || name.includes('black161')) { material.roughness = .48; }
      if (name.includes('interior') || name.includes('dash11')) { material.roughness = .72; interiorMeshes.push(object); }
      if (name.includes('logo')) material.roughness = .35;
      if (name.includes('livery1')) { object.visible = false; }
    }
  });
  const plateCanvas=document.createElement('canvas');plateCanvas.width=256;plateCanvas.height=72;const ctx=plateCanvas.getContext('2d');ctx.fillStyle='#101a1c';ctx.fillRect(0,0,256,72);ctx.strokeStyle='#7b8b83';ctx.lineWidth=3;ctx.strokeRect(3,3,250,66);ctx.fillStyle='#edf0df';ctx.font='700 34px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('M3  COMP',128,38);const plateTexture=new THREE.CanvasTexture(plateCanvas);plateTexture.colorSpace=THREE.SRGBColorSpace;const plate=new THREE.Mesh(new THREE.PlaneGeometry(.56,.16),new THREE.MeshStandardMaterial({map:plateTexture,roughness:.5}));plate.position.set(0,.55,-2.39);plate.rotation.y=Math.PI;wrapper.add(plate);
  return { group: wrapper, paintMaterials, glassMaterials, interiorMeshes, size: size.clone().multiplyScalar(scale) };
}

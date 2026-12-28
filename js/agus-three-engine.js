/**
 * =========================================================================
 *  AGUS 3D REAL — MOTOR THREE.JS PBR + MÁQUINA DE ESTADOS + BLEND SPACE
 * =========================================================================
 *  Carga automáticamente un modelo 3D real de Agus con rigging/animaciones
 *  desde assets/personaje/3d/ sin cambiar nada de código:
 *
 *  Formatos plug-and-play soportados:
 *   A) Un solo archivo assets/personaje/3d/agus.glb con animaciones embebidas
 *      (sit / idle / walk / wave / dance)
 *   B) assets/personaje/3d/agus.glb (malla base) + clips Mixamo/Tripo (.fbx):
 *      sit.fbx, walk.fbx, wave.fbx, dance.fbx (y opcional idle.fbx)
 *   C) Los archivos Mixamo/Tripo directos ("With Skin"):
 *      sit.fbx, walk.fbx, wave.fbx, dance.fbx
 *
 *  Pipeline de animación estilo videojuego:
 *   1) Materiales PBR diferenciados mate/Pixar (cero plástico brillante)
 *   2) Iluminación de estudio de 3 puntos (softbox arriba-izq + fill + rim)
 *      + luz puntual roja LED sobre el joystick PS5 + sombra de contacto real
 *   3) Máquina de estados con Crossfades suaves + Blend Space por velocidad
 *      (idle <-> walk mezclado en vivo según aceleración/frenado; cero foot sliding)
 *   4) Animación secundaria procedural aditiva sobre huesos del rig:
 *      seguimiento natural de cabeza/cuello al puntero, respiración suave en
 *      pecho, inclinación por inercia en curvas y micro-rebote de lentes 3D
 * =========================================================================
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const BASE_PATH = "assets/personaje/3d/";

async function fileExists(url) {
  try {
    const res = await fetch(url, { method: "HEAD", cache: "no-store" });
    return res.ok;
  } catch (_) {
    return false;
  }
}

function damp(cur, target, lambda, dt) {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function dampAngle(cur, target, lambda, dt) {
  const diff = normalizeAngle(target - cur);
  return cur + diff * (1 - Math.exp(-lambda * dt));
}

/**
 * Convierte materiales importados del .glb/.fbx en PBR mate/suave tipo Pixar
 */
function enhancePixarPBR(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const name = `${obj.name || ""} ${(obj.material && obj.material.name) || ""}`.toLowerCase();
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];

    const upgraded = materials.map((mat) => {
      if (!mat) return mat;

      let roughness = 0.86;
      let sheen = 0.32;
      let sheenRoughness = 0.82;
      let sheenColor = new THREE.Color(0xfff5f0);
      let envIntensity = 0.45;

      if (/skin|face|head|body|hand|arm|ear|piel/.test(name)) {
        // Piel suave con ligera calidez subsurface
        roughness = 0.64;
        sheen = 0.34;
        sheenRoughness = 0.68;
        sheenColor = new THREE.Color(0xffb5a0);
        envIntensity = 0.4;
      } else if (/hair|pelo|brow|mustache|bigote/.test(name)) {
        // Cabello esculpido sedoso
        roughness = 0.5;
        sheen = 0.38;
        sheenRoughness = 0.52;
        sheenColor = new THREE.Color(0x524038);
        envIntensity = 0.5;
      } else if (/jean|pant|denim|trouser/.test(name)) {
        // Jean denim mate
        roughness = 0.95;
        sheen = 0.28;
        sheenRoughness = 0.9;
        sheenColor = new THREE.Color(0xb8cde0);
        envIntensity = 0.28;
      } else if (/shirt|tee|remera|cloth|top/.test(name)) {
        // Remera de algodón mate
        roughness = 0.92;
        sheen = 0.42;
        sheenRoughness = 0.88;
        sheenColor = new THREE.Color(0xffffff);
        envIntensity = 0.32;
      } else if (/shoe|sneaker|zapa|sole|boot/.test(name)) {
        // Zapatillas goma / cuero suave
        roughness = 0.7;
        sheen = 0.14;
        sheenRoughness = 0.75;
        envIntensity = 0.42;
      } else if (/eye|ojo|lens/.test(name)) {
        // Ojos con brillo húmedo natural
        roughness = 0.16;
        sheen = 0.0;
        envIntensity = 0.85;
      }

      const phys = new THREE.MeshPhysicalMaterial({
        color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
        map: mat.map || null,
        normalMap: mat.normalMap || null,
        normalScale: mat.normalScale ? mat.normalScale.clone() : new THREE.Vector2(0.85, 0.85),
        aoMap: mat.aoMap || null,
        aoMapIntensity: 0.95,
        roughnessMap: mat.roughnessMap || null,
        roughness,
        metalness: 0.0,
        clearcoat: 0.0,
        sheen,
        sheenRoughness,
        sheenColor,
        envMapIntensity: envIntensity,
        skinning: Boolean(obj.isSkinnedMesh)
      });

      if (phys.map) {
        phys.map.colorSpace = THREE.SRGBColorSpace;
      }
      return phys;
    });

    obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
  });
}

/**
 * Localiza huesos clave del esqueleto (compatible con Mixamo, Tripo3D y rigs estándar)
 */
function findRigBones(root) {
  const bones = {
    head: null,
    neck: null,
    spine: null,
    chest: null
  };

  root.traverse((obj) => {
    if (!obj.isBone) return;
    const n = (obj.name || "").toLowerCase();
    if (!bones.head && /head|cabeza/.test(n) && !/top|end|nub/.test(n)) {
      bones.head = obj;
    } else if (!bones.neck && /neck|cuello/.test(n)) {
      bones.neck = obj;
    } else if (!bones.chest && /(spine2|spine_02|chest|upperchest|pecho)/.test(n)) {
      bones.chest = obj;
    } else if (!bones.spine && /(spine1|spine_01|spine$|torso)/.test(n)) {
      bones.spine = obj;
    }
  });

  if (!bones.chest) bones.chest = bones.spine;
  return bones;
}

/**
 * Lentes negros 3D acoplados directamente al hueso de la cabeza del rig
 */
function build3DSunglasses() {
  const group = new THREE.Group();
  group.name = "Agus3DSunglasses";

  const frameMat = new THREE.MeshPhysicalMaterial({
    color: 0x121012,
    roughness: 0.28,
    metalness: 0.1,
    clearcoat: 0.45
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0x09080b,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12
  });

  const lensGeo = new THREE.BoxGeometry(0.16, 0.095, 0.022);
  const leftLens = new THREE.Mesh(lensGeo, lensMat);
  leftLens.position.set(-0.1, 0, 0);
  const rightLens = new THREE.Mesh(lensGeo, lensMat);
  rightLens.position.set(0.1, 0, 0);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.022, 0.022), frameMat);
  bridge.position.set(0, 0.015, 0);

  const armGeo = new THREE.BoxGeometry(0.018, 0.02, 0.22);
  const leftArm = new THREE.Mesh(armGeo, frameMat);
  leftArm.position.set(-0.18, 0.015, -0.105);
  const rightArm = new THREE.Mesh(armGeo, frameMat);
  rightArm.position.set(0.18, 0.015, -0.105);

  group.add(leftLens, rightLens, bridge, leftArm, rightArm);
  group.visible = false;
  return group;
}

function attachSunglasses(root, headBone) {
  const glasses = build3DSunglasses();
  if (headBone) {
    glasses.position.set(0, 0.08, 0.22);
    headBone.add(glasses);
  } else {
    glasses.position.set(0, 1.38, 0.25);
    root.add(glasses);
  }
  return {
    group: glasses,
    baseY: glasses.position.y
  };
}

function findClipByKind(clips, kind) {
  const patterns = {
    sit: /sit|sentad|idle_sit/i,
    idle: /idle|stand|breath|quiet/i,
    walk: /walk|camin|run|strafe|loco/i,
    wave: /wave|salud|hello/i,
    dance: /dance|techno|house|hip|groove|bail/i
  };
  const rx = patterns[kind];
  if (!rx) return null;
  return clips.find((c) => rx.test(c.name || "")) || null;
}

function normalizeModelScaleAndGround(model) {
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);

  const targetHeight = 1.68;
  const scale = targetHeight / Math.max(0.001, size.y);
  model.scale.multiplyScalar(scale);

  model.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(model);
  const center2 = new THREE.Vector3();
  box2.getCenter(center2);
  model.position.x -= center2.x;
  model.position.z -= center2.z;
  model.position.y -= box2.min.y;
}

async function createAgusThreeEngine(containerCanvas) {
  const [hasGlb, hasSitFbx, hasIdleFbx, hasWalkFbx, hasWaveFbx, hasDanceFbx] = await Promise.all([
    fileExists(`${BASE_PATH}agus.glb`),
    fileExists(`${BASE_PATH}sit.fbx`),
    fileExists(`${BASE_PATH}idle.fbx`),
    fileExists(`${BASE_PATH}walk.fbx`),
    fileExists(`${BASE_PATH}wave.fbx`),
    fileExists(`${BASE_PATH}dance.fbx`)
  ]);

  if (!hasGlb && !hasSitFbx && !hasWalkFbx) {
    return null;
  }

  const renderer = new THREE.WebGLRenderer({
    canvas: containerCanvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(30, 3 / 4, 0.1, 30);
  camera.position.set(0, 1.02, 4.15);
  camera.lookAt(0, 0.86, 0);

  // =========================================================
  // ILUMINACIÓN DE ESTUDIO DE 3 PUNTOS (SOFTBOX + FILL + RIM)
  // =========================================================
  const keyLight = new THREE.DirectionalLight(0xfff6ee, 2.35);
  keyLight.position.set(-2.6, 4.2, 3.1);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 12;
  keyLight.shadow.camera.left = -1.8;
  keyLight.shadow.camera.right = 1.8;
  keyLight.shadow.camera.top = 2.4;
  keyLight.shadow.camera.bottom = -0.6;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.radius = 4.2;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0xf6f8ff, 0xe8d9d4, 0.85);
  scene.add(hemiLight);

  const fillLight = new THREE.DirectionalLight(0xeef3ff, 0.72);
  fillLight.position.set(2.8, 1.9, 2.2);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffe9ec, 1.38);
  rimLight.position.set(1.5, 2.6, -3.2);
  scene.add(rimLight);

  // Luz puntual roja LED (rebote sobre jean/zapatilla en el DualSense + baile techno)
  const ledPointLight = new THREE.PointLight(0xe82436, 0, 3.2, 2.0);
  ledPointLight.position.set(-0.75, 0.35, 0.65);
  scene.add(ledPointLight);

  // Plano receptor de sombra de contacto suave
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.ShadowMaterial({ opacity: 0.28 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.002;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  // =========================================================
  // CARGA DEL RIG (.GLB / .FBX) Y CLIPS DE ANIMACIÓN
  // =========================================================
  const gltfLoader = new GLTFLoader();
  const fbxLoader = new FBXLoader();

  const characterPivot = new THREE.Group();
  scene.add(characterPivot);

  let baseModel = null;
  const rawClips = { sit: null, idle: null, walk: null, wave: null, dance: null };

  if (hasGlb) {
    const gltf = await gltfLoader.loadAsync(`${BASE_PATH}agus.glb`);
    baseModel = gltf.scene;
    if (Array.isArray(gltf.animations) && gltf.animations.length > 0) {
      rawClips.sit = findClipByKind(gltf.animations, "sit") || gltf.animations[0];
      rawClips.idle = findClipByKind(gltf.animations, "idle");
      rawClips.walk = findClipByKind(gltf.animations, "walk");
      rawClips.wave = findClipByKind(gltf.animations, "wave");
      rawClips.dance = findClipByKind(gltf.animations, "dance");
    }
  } else {
    const firstFile = hasSitFbx ? "sit.fbx" : "walk.fbx";
    const fbx = await fbxLoader.loadAsync(`${BASE_PATH}${firstFile}`);
    baseModel = fbx;
    if (fbx.animations && fbx.animations[0]) {
      rawClips[hasSitFbx ? "sit" : "walk"] = fbx.animations[0];
    }
  }

  const extraClipJobs = [
    ["sit", hasSitFbx],
    ["idle", hasIdleFbx],
    ["walk", hasWalkFbx],
    ["wave", hasWaveFbx],
    ["dance", hasDanceFbx]
  ];
  for (const [kind, exists] of extraClipJobs) {
    if (!exists || rawClips[kind]) continue;
    try {
      const fbxClipObj = await fbxLoader.loadAsync(`${BASE_PATH}${kind}.fbx`);
      if (fbxClipObj.animations && fbxClipObj.animations[0]) {
        rawClips[kind] = fbxClipObj.animations[0];
      }
    } catch (_) {}
  }

  enhancePixarPBR(baseModel);
  normalizeModelScaleAndGround(baseModel);
  characterPivot.add(baseModel);

  const rigBones = findRigBones(baseModel);
  const glassesRig = attachSunglasses(baseModel, rigBones.head);

  // =========================================================
  // MÁQUINA DE ESTADOS + BLEND SPACE POR VELOCIDAD
  // =========================================================
  const mixer = new THREE.AnimationMixer(baseModel);
  const actions = {};
  const fallbackClip = rawClips.idle || rawClips.wave || rawClips.sit || rawClips.walk;

  ["sit", "idle", "walk", "wave", "dance"].forEach((k) => {
    const clip = rawClips[k] || fallbackClip;
    if (clip) {
      const act = mixer.clipAction(clip);
      act.enabled = true;
      act.setEffectiveWeight(0);
      act.play();
      actions[k] = act;
    }
  });

  // Pesos continuos de cada estado para Blend Space y Crossfades sin cortes bruscos
  const weights = { sit: 1, idle: 0, walk: 0, wave: 0, dance: 0 };
  if (actions.sit) actions.sit.setEffectiveWeight(1);

  // Estado suavizado de giro y animación secundaria procedural
  const animState = {
    yaw: 0,
    headYaw: 0,
    headPitch: 0,
    spineRoll: 0,
    spinePitch: 0
  };

  return {
    resize(cssW, cssH) {
      renderer.setSize(cssW, cssH, false);
      camera.aspect = Math.max(0.2, cssW / Math.max(1, cssH));
      camera.updateProjectionMatrix();
    },
    update(params) {
      const dt = Math.min(0.05, Math.max(0.001, params.dt || 0.016));
      const mode = params.mode || "sitting";
      const vx = params.vx || 0;
      const vy = params.vy || 0;
      const musicOn = Boolean(params.musicOn);
      const seatedOnPs5 = Boolean(params.seatedOnPs5);
      const tSec = params.tSec || 0;
      const beatPhase = params.beatPhase || 0;
      const speed = Math.hypot(vx, vy);

      // 1) Blend Space continuo por estado y velocidad real (idle <-> walk sin cortes!)
      const targetWeights = { sit: 0, idle: 0, walk: 0, wave: 0, dance: 0 };
      if (mode === "sitting") {
        targetWeights.sit = 1;
      } else if (mode === "dancing" && musicOn) {
        targetWeights.dance = 1;
      } else if (mode === "walking") {
        // Blend Space real: al acelerar/frenar mezcla suavemente idle y walk según velocidad
        const walkBlend = Math.max(0, Math.min(1, (speed - 4) / 42));
        targetWeights.walk = walkBlend;
        targetWeights.idle = 1 - walkBlend;
      } else {
        targetWeights.wave = 1;
      }

      const blendSpeed = 7.5;
      Object.keys(weights).forEach((k) => {
        weights[k] = damp(weights[k], targetWeights[k], blendSpeed, dt);
        if (actions[k]) {
          actions[k].setEffectiveWeight(weights[k]);
        }
      });

      // 2) Orientación anatómica coherente + ritmo de paso acoplado (cero foot sliding)
      let targetYaw = 0;
      if (mode === "walking" && speed > 5) {
        targetYaw = Math.atan2(vx, Math.max(20, Math.abs(vy) * 0.65 + 30));
        targetYaw = Math.max(-0.98, Math.min(0.98, targetYaw));
        if (actions.walk) {
          actions.walk.timeScale = Math.max(0.58, Math.min(1.6, speed / 70));
        }
      } else if (mode === "dancing") {
        targetYaw = Math.sin(tSec * 2.8) * 0.34;
        if (actions.dance) actions.dance.timeScale = 1.05;
      } else if (mode === "sitting") {
        targetYaw = seatedOnPs5 ? -0.14 : 0;
      } else {
        targetYaw = (params.cursorLookX || 0) * 0.32;
      }

      const prevYaw = animState.yaw;
      animState.yaw = dampAngle(animState.yaw, targetYaw, 8.5, dt);
      const yawVel = normalizeAngle(animState.yaw - prevYaw) / dt;
      characterPivot.rotation.y = animState.yaw;

      // Avanzar mezcla de keyframes del rig
      mixer.update(dt);

      // 3) ANIMACIÓN SECUNDARIA PROCEDURAL ADITIVA (rompe lo robótico!)
      //    a) Seguimiento suave de cuello/cabeza hacia el puntero del mouse/dedo
      const desiredHeadYaw = Math.max(-0.42, Math.min(0.42, (params.cursorLookX || 0) * 0.36));
      const desiredHeadPitch = Math.max(-0.22, Math.min(0.22, (params.cursorLookY || 0) * 0.2));
      animState.headYaw = damp(animState.headYaw, desiredHeadYaw, 7.0, dt);
      animState.headPitch = damp(animState.headPitch, desiredHeadPitch, 7.0, dt);

      if (rigBones.neck) {
        rigBones.neck.rotation.y += animState.headYaw * 0.36;
        rigBones.neck.rotation.x += animState.headPitch * 0.35;
      }
      if (rigBones.head) {
        rigBones.head.rotation.y += animState.headYaw * 0.64;
        rigBones.head.rotation.x += animState.headPitch * 0.65;
      }

      //    b) Inercia del torso al girar en curvas + respiración orgánica suave
      const desiredRoll = Math.max(-0.14, Math.min(0.14, -yawVel * 0.045));
      const desiredPitch = mode === "walking" ? Math.min(0.09, speed * 0.0009) : 0;
      animState.spineRoll = damp(animState.spineRoll, desiredRoll, 8.0, dt);
      animState.spinePitch = damp(animState.spinePitch, desiredPitch, 6.5, dt);

      const breathe = Math.sin(tSec * (musicOn ? 5.6 : 2.1));
      if (rigBones.spine) {
        rigBones.spine.rotation.z += animState.spineRoll;
        rigBones.spine.rotation.x += animState.spinePitch + breathe * 0.018;
      }
      if (rigBones.chest && rigBones.chest !== rigBones.spine) {
        rigBones.chest.rotation.x += breathe * 0.022;
      }

      // 4) Lentes negros 3D con micro-rebote al beat cuando suenan las canciones
      glassesRig.group.visible = musicOn;
      if (musicOn) {
        const beatHop = Math.pow(Math.sin(beatPhase * Math.PI), 0.85);
        glassesRig.group.position.y = glassesRig.baseY + beatHop * 0.006;
      }

      // 5) Sombra de contacto + luz puntual roja LED (PS5 / techno)
      shadowPlane.material.opacity =
        mode === "jumping" || mode === "dragged" ? 0.0 : seatedOnPs5 ? 0.34 : 0.24;

      if (seatedOnPs5) {
        ledPointLight.position.set(-0.72, 0.32, 0.65);
        ledPointLight.intensity = 1.65 + 0.75 * Math.sin(tSec * 2.6);
      } else if (mode === "dancing" && musicOn) {
        ledPointLight.position.set(Math.sin(tSec * 3.8) * 1.1, 0.9, 0.9);
        ledPointLight.intensity = 1.55;
      } else {
        ledPointLight.intensity = 0;
      }

      renderer.render(scene, camera);
    }
  };
}

window.AgusThreeEngine = {
  tryInit: createAgusThreeEngine
};

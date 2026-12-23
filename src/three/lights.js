import * as THREE from 'three';

// One window on the upper left. By night the window goes blue and a lamp comes on.
export function addLights(scene, { reach = 6, map = 1024 } = {}) {
  const sky = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  key.position.set(-4.5, 7, 6.5);
  key.castShadow = true;
  key.shadow.mapSize.set(map, map);
  Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 30 });
  key.shadow.radius = 4;
  key.shadow.bias = -.0006;
  key.shadow.normalBias = .03;
  const rim = new THREE.DirectionalLight();
  rim.position.set(5, 4, -5);
  const lamp = new THREE.DirectionalLight('#ffc98a', 0);
  lamp.position.set(6, 2.5, 5);
  scene.add(sky, key, rim, lamp);
  const bounce = new THREE.Color();
  // wall: light bouncing back off the painted wall and floor
  const setNight = (night, wall = '#ffe9d8') => {
    sky.color.set(night ? '#9fb4e8' : '#ffffff');
    sky.groundColor.set(night ? '#5a4a66' : '#fff6ee').lerp(bounce.set(wall), .3);
    sky.intensity = night ? 1.05 : 2.35;
    key.color.set(night ? '#c4d6ff' : '#fff0d8');
    key.intensity = night ? 1.5 : 2.3;
    rim.color.set(night ? '#8fb0ff' : '#ffffff');
    rim.intensity = night ? 1.5 : 1.7;
    lamp.intensity = 1.5;
    lamp.visible = !!night;
  };
  setNight(false);
  return { setNight, key };
}

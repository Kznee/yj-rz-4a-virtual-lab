import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Build the Three.js model from simple shapes, keeping A/B/C independently movable. */
export function createInstrument(THREE, host, onSelect) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(5.2, 4.4, 6.8);
  camera.lookAt(0, 1.45, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.replaceChildren(renderer.domElement);
  const orbit = new OrbitControls(camera, renderer.domElement);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.065;
  orbit.minDistance = 5.6;
  orbit.maxDistance = 14;
  orbit.target.set(0, 1.45, 0);
  orbit.update();

  scene.add(new THREE.HemisphereLight(0xc7e4ef, 0x14212d, 2.1));
  const key = new THREE.DirectionalLight(0xfff0dc, 3.4);
  key.position.set(-3.8, 7, 5.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x72cfd0, 1.6);
  fill.position.set(5, 3.6, -4.5);
  scene.add(fill);

  const materials = {
    panel: new THREE.MeshStandardMaterial({ color: 0x8f9da2, metalness: 0.48, roughness: 0.42 }),
    panelEdge: new THREE.MeshStandardMaterial({ color: 0x52616a, metalness: 0.63, roughness: 0.34 }),
    black: new THREE.MeshStandardMaterial({ color: 0x111a20, metalness: 0.28, roughness: 0.46 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x171d20, roughness: 0.72 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc5d0d1, metalness: 0.88, roughness: 0.24 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x62737a, metalness: 0.85, roughness: 0.29 }),
    aluminum: new THREE.MeshStandardMaterial({ color: 0xb7c5c9, metalness: 0.8, roughness: 0.28 }),
    material: new THREE.MeshStandardMaterial({ color: 0x302f37, metalness: 0.08, roughness: 0.87 }),
    green: new THREE.MeshStandardMaterial({ color: 0x1aa177, emissive: 0x0d553c, roughness: 0.34 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc74645, emissive: 0x5c1716, roughness: 0.34 }),
  };
  const clickable = (mesh, partId) => { mesh.userData.partId = partId; return mesh; };
  const addBox = (parent, size, position, material, partId = 'instrument') => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    clickable(mesh, partId);
    parent.add(mesh);
    return mesh;
  };
  const addCylinder = (parent, radiusTop, radiusBottom, height, position, material, partId, segments = 64) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
    mesh.position.set(...position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    clickable(mesh, partId);
    parent.add(mesh);
    return mesh;
  };

  const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 72), new THREE.MeshStandardMaterial({ color: 0x142632, roughness: 0.9, metalness: 0.12 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.47;
  floor.receiveShadow = true;
  scene.add(floor);

  // The rectangular gray electronics housing follows the supplied instrument photo.
  const housing = new THREE.Group();
  scene.add(housing);
  addBox(housing, [4.2, 1.42, 2.16], [0, 0.18, 0], materials.panel);
  addBox(housing, [4.22, 0.08, 2.18], [0, -0.54, 0], materials.panelEdge);
  addBox(housing, [4.24, 0.09, 2.2], [0, 0.92, 0], materials.steelDark);
  addBox(housing, [4.08, 0.035, 0.035], [0, 0.8, 1.09], new THREE.MeshStandardMaterial({ color: 0xc2ced0, metalness: 0.56, roughness: 0.37 }));

  function canvasLabel(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    draw(ctx, width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return { canvas, ctx, texture };
  }
  const titleTexture = canvasLabel(1024, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#7b342c';
    ctx.font = '600 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('YJ-RZ-4A  数字智能化热学综合实验仪', w / 2, h / 2);
  });
  const titlePlate = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 0.39), new THREE.MeshBasicMaterial({ map: titleTexture.texture, transparent: true, toneMapped: false }));
  titlePlate.position.set(0, 0.72, 1.092);
  clickable(titlePlate, 'instrument');
  housing.add(titlePlate);

  function makeDisplay(type) {
    const display = canvasLabel(512, 180, (ctx, w, h) => {
      ctx.fillStyle = '#071015';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#37454a';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '500 82px monospace';
      ctx.fillStyle = '#7df2d9';
      ctx.shadowColor = '#55e6ce';
      ctx.shadowBlur = 18;
      ctx.fillText(type === 'temperature' ? '24.0' : '0000', w / 2, h / 2 + 4);
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.83, 0.29), new THREE.MeshBasicMaterial({ map: display.texture, transparent: type === 'temperature', toneMapped: false }));
    screen.position.z = 0.006;
    return { screen, ...display };
  }
  const tempDisplay = makeDisplay('temperature');
  tempDisplay.screen.position.set(-1.18, 0.25, 1.097);
  clickable(tempDisplay.screen, 'temperature');
  housing.add(tempDisplay.screen);
  const timerDisplay = makeDisplay('timer');
  timerDisplay.screen.position.set(1.18, 0.25, 1.097);
  clickable(timerDisplay.screen, 'timer');
  housing.add(timerDisplay.screen);
  const displayCaption = (text, x) => {
    const item = canvasLabel(256, 96, (ctx, w, h) => {
      ctx.fillStyle = '#893f34'; ctx.font = '600 72px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, w / 2, h / 2);
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.1), new THREE.MeshBasicMaterial({ map: item.texture, transparent: true, toneMapped: false }));
    mesh.position.set(x, 0.25, 1.098); clickable(mesh, text === '℃' ? 'temperature' : 'timer'); housing.add(mesh);
  };
  displayCaption('℃', -0.67);
  displayCaption('s', 1.7);

  // The labels and controls below are kept generic where the photograph is unclear.
  const knobMaterial = new THREE.MeshStandardMaterial({ color: 0x333e43, metalness: 0.38, roughness: 0.5 });
  for (const x of [-1.54, -0.91]) {
    addCylinder(housing, 0.16, 0.16, 0.1, [x, -0.27, 1.16], materials.steelDark, 'panel-control', 40).rotation.x = Math.PI / 2;
    addCylinder(housing, 0.125, 0.125, 0.09, [x, -0.27, 1.22], knobMaterial, 'panel-control', 40).rotation.x = Math.PI / 2;
  }
  for (const x of [-1.55, -1.12]) {
    addCylinder(housing, 0.12, 0.12, 0.13, [x, -0.28, 1.13], materials.steel, 'panel-connector', 40).rotation.x = Math.PI / 2;
    addCylinder(housing, 0.07, 0.07, 0.035, [x, -0.28, 1.21], materials.rubber, 'panel-connector', 32).rotation.x = Math.PI / 2;
  }
  for (const [x, material] of [[-0.34, materials.green], [0.22, materials.red], [0.79, materials.green], [1.34, materials.red]]) {
    addBox(housing, [0.22, 0.2, 0.1], [x, -0.25, 1.15], materials.panelEdge, 'panel-control');
    addBox(housing, [0.15, 0.13, 0.08], [x, -0.24, 1.21], material, 'panel-control');
  }

  // Black insulating frame and stand under the cylindrical thermal assembly.
  const stand = new THREE.Group();
  scene.add(stand);
  addBox(stand, [4.45, 0.15, 0.34], [0, 1.04, 0.12], materials.black);
  addBox(stand, [4.45, 0.15, 0.28], [0, 1.04, -0.98], materials.black);
  for (const x of [-1.91, 1.91]) {
    addBox(stand, [0.2, 0.54, 0.22], [x, 1.23, 0.08], materials.black);
    addBox(stand, [0.17, 0.78, 0.18], [x, 1.43, -0.94], materials.black);
    addBox(stand, [0.16, 0.28, 0.19], [x, 1.14, 1.0], materials.black);
    addCylinder(stand, 0.09, 0.09, 0.12, [x, 1.07, -0.94], materials.steelDark, 'support');
  }
  // Two rails sit directly below A, with short uprights connecting them to the outer frame.
  for (const z of [-0.55, 0.55]) addBox(stand, [2.48, 0.12, 0.18], [0, 1.69, z], materials.black);
  for (const x of [-1.14, 1.14]) {
    for (const z of [-0.55, 0.55]) addBox(stand, [0.13, 0.65, 0.13], [x, 1.365, z], materials.black);
  }

  const layerA = new THREE.Group();
  layerA.position.y = 1.96;
  scene.add(layerA);
  addCylinder(layerA, 0.91, 0.91, 0.28, [0, 0, 0], materials.aluminum, 'A');
  addCylinder(layerA, 0.83, 0.83, 0.055, [0, -0.168, 0], materials.steelDark, 'A');
  addCylinder(layerA, 0.68, 0.68, 0.024, [0, 0.153, 0], new THREE.MeshStandardMaterial({ color: 0xd8e0df, metalness: 0.83, roughness: 0.24 }), 'A');
  addCylinder(layerA, 0.055, 0.055, 0.075, [0.71, -0.02, 0.5], materials.steelDark, 'temperature');

  const layerB = new THREE.Group();
  layerB.position.y = 2.205;
  scene.add(layerB);
  addCylinder(layerB, 0.81, 0.81, 0.19, [0, 0, 0], materials.material, 'B');
  addCylinder(layerB, 0.78, 0.78, 0.035, [0, 0.11, 0], new THREE.MeshStandardMaterial({ color: 0x4a4950, roughness: 0.82 }), 'B');

  const layerC = new THREE.Group();
  layerC.position.y = 2.45;
  scene.add(layerC);
  addCylinder(layerC, 0.81, 0.81, 0.13, [0, 0, 0], materials.steelDark, 'C');
  addCylinder(layerC, 0.76, 0.81, 0.36, [0, 0.235, 0], materials.steel, 'C');
  addCylinder(layerC, 0.79, 0.79, 0.1, [0, 0.465, 0], materials.steelDark, 'C');
  addCylinder(layerC, 0.72, 0.72, 0.08, [0, 0.55, 0], materials.steel, 'C');
  addCylinder(layerC, 0.12, 0.12, 0.13, [0, 0.66, 0], materials.steelDark, 'C', 40);
  addCylinder(layerC, 0.06, 0.06, 0.12, [0, 0.77, 0], materials.steel, 'temperature', 32);
  // A dark band and the small sensor cap echo the reference photo without asserting hidden internals.
  addCylinder(layerC, 0.817, 0.817, 0.07, [0, 0.37, 0], new THREE.MeshStandardMaterial({ color: 0x342e29, metalness: 0.38, roughness: 0.5 }), 'C');
  addCylinder(layerC, 0.032, 0.032, 0.02, [0.27, 0.235, 0.75], materials.black, 'C', 24);

  const partGroups = { A: layerA, B: layerB, C: layerC };
  const homeY = { A: 1.96, B: 2.205, C: 2.45 };
  const destinations = { A: 1.67, B: 2.43, C: 3.04 };
  const calloutSvg = document.querySelector('#part-leader-layer');
  const calloutLayer = document.querySelector('#part-callouts');
  const calloutConfig = {
    A: { y: 0, radius: 0.86, lane: 40 },
    B: { y: 0, radius: 0.76, lane: 0 },
    C: { y: 0.28, radius: 0.76, lane: -40 },
  };
  function updateCallouts() {
    if (!calloutSvg || !calloutLayer) return;
    const overlayRect = calloutLayer.getBoundingClientRect();
    const canvasRect = renderer.domElement.getBoundingClientRect();
    const offsetX = canvasRect.left - overlayRect.left;
    const offsetY = canvasRect.top - overlayRect.top;
    const width = overlayRect.width;
    const height = overlayRect.height;
    calloutSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    for (const [id, group] of Object.entries(partGroups)) {
      const label = calloutLayer.querySelector(`[data-part-callout="${id}"]`);
      const path = calloutSvg.querySelector(`#leader-${id}`);
      const dot = calloutSvg.querySelector(`#anchor-${id}`);
      if (!label || !path || !dot) continue;
      if (!group.visible) {
        label.hidden = true;
        path.setAttribute('d', '');
        dot.setAttribute('visibility', 'hidden');
        continue;
      }
      label.hidden = false;
      dot.setAttribute('visibility', 'visible');
      const config = calloutConfig[id];
      const center = group.localToWorld(new THREE.Vector3(0, config.y, 0));
      const towardCamera = camera.position.clone().sub(center).normalize();
      const projected = center.addScaledVector(towardCamera, config.radius).project(camera);
      const anchorX = (projected.x * 0.5 + 0.5) * canvasRect.width + offsetX;
      const anchorY = (-projected.y * 0.5 + 0.5) * canvasRect.height + offsetY;
      dot.setAttribute('cx', anchorX.toFixed(1));
      dot.setAttribute('cy', anchorY.toFixed(1));
      const labelWidth = label.offsetWidth || 140;
      const labelHeight = label.offsetHeight || 34;
      const side = anchorX < width * 0.5 ? 'right' : 'left';
      const left = side === 'right' ? width - labelWidth - 16 : 16;
      const top = Math.max(50, Math.min(height - labelHeight - 56, anchorY + config.lane - labelHeight / 2));
      label.style.left = `${left}px`;
      label.style.top = `${top}px`;
      const endX = side === 'right' ? left : left + labelWidth;
      const endY = top + labelHeight / 2;
      const bendX = side === 'right' ? Math.min(anchorX + 28, endX - 12) : Math.max(anchorX - 28, endX + 12);
      path.setAttribute('d', `M ${anchorX.toFixed(1)} ${anchorY.toFixed(1)} L ${bendX.toFixed(1)} ${anchorY.toFixed(1)} L ${endX.toFixed(1)} ${endY.toFixed(1)}`);
    }
  }
  let exploded = false;
  let temperature = 24.0;
  let elapsed = 0;
  let heating = false;
  let temperatureAnimationFrame = 0;
  let clock;

  function paintDisplay(target, value, decimals = 1) {
    const { ctx, canvas, texture } = target;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#071015'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#37454a'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '500 82px monospace';
    ctx.fillStyle = heating ? '#8bffdb' : '#7df2d9'; ctx.shadowColor = '#55e6ce'; ctx.shadowBlur = 18;
    ctx.fillText(typeof value === 'number' ? value.toFixed(decimals) : value, canvas.width / 2, canvas.height / 2 + 4);
    ctx.shadowBlur = 0; texture.needsUpdate = true;
  }
  function transitionTemperatureDisplay(value) {
    cancelAnimationFrame(temperatureAnimationFrame);
    const material = tempDisplay.screen.material;
    const startedAt = performance.now();
    const duration = 90;
    const fromOpacity = material.opacity;
    const dimOpacity = 0.12;
    function fadeOut(now) {
      const progress = Math.min((now - startedAt) / duration, 1);
      material.opacity = fromOpacity + (dimOpacity - fromOpacity) * progress;
      if (progress < 1) {
        temperatureAnimationFrame = requestAnimationFrame(fadeOut);
        return;
      }
      paintDisplay(tempDisplay, value, 1);
      const fadeInStartedAt = now;
      function fadeIn(time) {
        const fadeProgress = Math.min((time - fadeInStartedAt) / duration, 1);
        material.opacity = dimOpacity + (1 - dimOpacity) * fadeProgress;
        if (fadeProgress < 1) temperatureAnimationFrame = requestAnimationFrame(fadeIn);
        else { material.opacity = 1; temperatureAnimationFrame = 0; }
      }
      temperatureAnimationFrame = requestAnimationFrame(fadeIn);
    }
    temperatureAnimationFrame = requestAnimationFrame(fadeOut);
  }
  function updateModelReadouts(next = {}) {
    const previousHeating = heating;
    const temperatureChanged = Number.isFinite(next.temperature) && next.temperature !== temperature;
    if (temperatureChanged) temperature = next.temperature;
    if (Number.isFinite(next.elapsed)) elapsed = next.elapsed;
    if (typeof next.heating === 'boolean') heating = next.heating;
    if (temperatureChanged || heating !== previousHeating) {
      if (temperatureChanged && next.transitionTemperature) transitionTemperatureDisplay(temperature);
      else {
        cancelAnimationFrame(temperatureAnimationFrame);
        temperatureAnimationFrame = 0;
        tempDisplay.screen.material.opacity = 1;
        paintDisplay(tempDisplay, temperature, 1);
      }
    }
    const elapsedSeconds = Math.floor(elapsed).toString().padStart(4, '0');
    paintDisplay(timerDisplay, elapsedSeconds, 0);
  }
  function setExploded(next) { exploded = next; }
  function resize() {
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  let downPosition;
  renderer.domElement.addEventListener('pointerdown', event => { downPosition = { x: event.clientX, y: event.clientY }; });
  renderer.domElement.addEventListener('pointerup', event => {
    if (!downPosition) return;
    const moved = Math.hypot(event.clientX - downPosition.x, event.clientY - downPosition.y) > 5;
    downPosition = undefined;
    if (moved) return;
    const bounds = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(scene.children, true).find(item => item.object.visible && item.object.userData.partId);
    if (hit) onSelect(hit.object.userData.partId);
  });

  function render() {
    clock = requestAnimationFrame(render);
    orbit.update();
    for (const [keyName, group] of Object.entries(partGroups)) {
      const target = exploded ? destinations[keyName] : homeY[keyName];
      group.position.y += (target - group.position.y) * 0.11;
    }
    updateCallouts();
    renderer.render(scene, camera);
  }
  render();

  return {
    scene,
    camera,
    renderer,
    partGroups,
    setExploded,
    updateModelReadouts,
    resetView() { camera.position.set(5.2, 4.4, 6.8); orbit.target.set(0, 1.45, 0); orbit.update(); },
    dispose() { cancelAnimationFrame(clock); cancelAnimationFrame(temperatureAnimationFrame); observer.disconnect(); orbit.dispose(); renderer.dispose(); host.replaceChildren(); },
  };
}

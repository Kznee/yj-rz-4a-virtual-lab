import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Build the Three.js model from simple shapes, keeping A/B/C independently movable. */
export function createInstrument(THREE, host, onSelect) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(5.2, 4.4, 6.8);
  camera.lookAt(0, 1.45, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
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
  const frontFill = new THREE.DirectionalLight(0xc8deea, 0.55);
  frontFill.position.set(3, 3.6, 7);
  scene.add(frontFill);

  const materials = {
    panel: new THREE.MeshStandardMaterial({ color: 0x8f9da2, metalness: 0.48, roughness: 0.42 }),
    panelEdge: new THREE.MeshStandardMaterial({ color: 0x52616a, metalness: 0.63, roughness: 0.34 }),
    black: new THREE.MeshStandardMaterial({ color: 0x111a20, metalness: 0.28, roughness: 0.46 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x171d20, roughness: 0.72 }),
    lead: new THREE.MeshStandardMaterial({ color: 0x717f7b, roughness: 0.75 }),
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
  function addSensorLead(parent, points) {
    const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.021, 6, false), materials.lead);
    parent.add(clickable(mesh, 'temperature'));
  }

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
  for (const x of [-0.76, -0.27]) {
    addCylinder(housing, 0.16, 0.16, 0.1, [x, -0.27, 1.16], materials.steelDark, 'panel-control', 40).rotation.x = Math.PI / 2;
    addCylinder(housing, 0.125, 0.125, 0.09, [x, -0.27, 1.22], knobMaterial, 'panel-control', 40).rotation.x = Math.PI / 2;
  }
  for (const x of [-1.68, -1.22]) {
    addCylinder(housing, 0.12, 0.12, 0.13, [x, -0.28, 1.13], materials.steel, 'panel-connector', 40).rotation.x = Math.PI / 2;
    addCylinder(housing, 0.07, 0.07, 0.035, [x, -0.28, 1.21], materials.rubber, 'panel-connector', 32).rotation.x = Math.PI / 2;
  }
  for (const [x, material] of [[0.2, materials.green], [0.65, materials.red], [1.1, materials.green], [1.55, materials.red]]) {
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
  addSensorLead(layerC, [[0, 0.825, 0], [-0.23, 0.98, -0.045], [-0.53, 0.88, -0.18], [-0.91, 0.48, -0.43]]);
  // A dark band and the small sensor cap echo the reference photo without asserting hidden internals.
  addCylinder(layerC, 0.817, 0.817, 0.07, [0, 0.37, 0], new THREE.MeshStandardMaterial({ color: 0x342e29, metalness: 0.38, roughness: 0.5 }), 'C');
  addCylinder(layerC, 0.032, 0.032, 0.02, [0.27, 0.235, 0.75], materials.black, 'C', 24);

  const partGroups = { A: layerA, B: layerB, C: layerC };
  const stacked = { A: [0, 1.96, 0], B: [0, 2.205, 0], C: [0, 2.45, 0] };
  const expanded = { A: [0, 1.67, 0], B: [0, 2.43, 0], C: [0, 3.04, 0] };
  const contact = { ...stacked, B: [-1.75, 1.92, 0.24], C: [0, 2.19, 0] };
  const separated = { ...contact, C: [1.74, 2.35, -0.26] };
  const positions = { stacked, contact, separated };
  const layerVisibility = { A: true, B: true, C: true };
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let assembly = 'stacked';
  host.dataset.assembly = assembly;
  const calloutSvg = document.querySelector('#part-leader-layer');
  const calloutLayer = document.querySelector('#part-callouts');
  const calloutConfig = {
    A: { y: 0, radius: 0.86, lane: 40 },
    B: { y: 0, radius: 0.76, lane: 0 },
    C: { y: 0.28, radius: 0.76, lane: -40 },
  };
  const callouts = Object.entries(partGroups).map(([id, group]) => ({
    id, group, label: calloutLayer?.querySelector(`[data-part-callout="${id}"]`),
    path: calloutSvg?.querySelector(`#leader-${id}`), dot: calloutSvg?.querySelector(`#anchor-${id}`),
  }));
  const center = new THREE.Vector3();
  const towardCamera = new THREE.Vector3();
  function updateCallouts() {
    if (!calloutSvg || !calloutLayer) return;
    const overlayRect = calloutLayer.getBoundingClientRect();
    const canvasRect = renderer.domElement.getBoundingClientRect();
    const offsetX = canvasRect.left - overlayRect.left;
    const offsetY = canvasRect.top - overlayRect.top;
    const width = overlayRect.width;
    const height = overlayRect.height;
    calloutSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    for (const { id, group, label, path, dot } of callouts) {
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
      group.localToWorld(center.set(0, config.y, 0));
      towardCamera.copy(camera.position).sub(center).normalize();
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
  let temperatureFadeStartedAt = null;
  let frameId = 0;
  let disposed = false;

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
  function updateTemperatureFade(now) {
    if (temperatureFadeStartedAt === null) return false;
    const material = tempDisplay.screen.material;
    const progress = Math.min(1, Math.max(0, (now - temperatureFadeStartedAt) / 150));
    material.opacity = 0.28 + 0.72 * progress;
    if (progress === 1 || motionPreference.matches) {
      material.opacity = 1;
      temperatureFadeStartedAt = null;
    }
    return temperatureFadeStartedAt !== null;
  }
  function updateModelReadouts(next = {}) {
    const previousHeating = heating;
    const temperatureChanged = Number.isFinite(next.temperature) && next.temperature !== temperature;
    const elapsedChanged = Number.isFinite(next.elapsed) && Math.floor(next.elapsed) !== elapsed;
    if (temperatureChanged) temperature = next.temperature;
    if (elapsedChanged) elapsed = Math.floor(next.elapsed);
    if (typeof next.heating === 'boolean') heating = next.heating;
    if (temperatureChanged || heating !== previousHeating) {
      paintDisplay(tempDisplay, temperature, 1);
      temperatureFadeStartedAt = temperatureChanged && next.transitionTemperature && !motionPreference.matches ? performance.now() : null;
      tempDisplay.screen.material.opacity = temperatureFadeStartedAt === null ? 1 : 0.28;
    }
    if (elapsedChanged || heating !== previousHeating) {
      paintDisplay(timerDisplay, elapsed.toString().padStart(4, '0'), 0);
    }
    if (temperatureChanged || elapsedChanged || heating !== previousHeating) requestRender();
  }
  function setExploded(next) {
    exploded = next;
    requestRender();
  }
  function setAssembly(next) {
    if (next === assembly) return;
    assembly = next;
    host.dataset.assembly = next;
    for (const [id, group] of Object.entries(partGroups)) {
      group.visible = assembly !== 'stacked' || layerVisibility[id];
    }
    requestRender();
  }
  function setLayerVisible(id, visible) {
    layerVisibility[id] = visible;
    partGroups[id].visible = assembly !== 'stacked' || visible;
    requestRender();
  }
  function resize() {
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(17)) / Math.min(1, camera.aspect / 1.12)));
    camera.updateProjectionMatrix();
    requestRender();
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
    const pickable = [housing, stand, ...Object.values(partGroups).filter(group => group.visible)];
    const hit = raycaster.intersectObjects(pickable, true).find(item => item.object.visible && item.object.userData.partId);
    if (hit) onSelect(hit.object.userData.partId);
  });

  function requestRender() {
    if (!disposed && !frameId) frameId = requestAnimationFrame(render);
  }
  const destination = new THREE.Vector3();
  function render(now) {
    frameId = 0;
    orbit.update();
    const targets = assembly === 'stacked' && exploded ? expanded : positions[assembly];
    let moving = false;
    for (const [id, group] of Object.entries(partGroups)) {
      const waitForSample = assembly === 'contact' && id === 'C' && layerB.position.x > -1.58 && !motionPreference.matches;
      destination.set(...(waitForSample ? stacked.C : targets[id]));
      if (motionPreference.matches || group.position.distanceToSquared(destination) < 0.00001) {
        group.position.copy(destination);
      } else {
        group.position.lerp(destination, 0.13);
        moving = true;
      }
    }
    const fading = updateTemperatureFade(now);
    updateCallouts();
    renderer.render(scene, camera);
    if (moving || fading) requestRender();
  }
  orbit.addEventListener('change', requestRender);
  motionPreference.addEventListener('change', requestRender);
  document.fonts?.ready.then(requestRender);
  requestRender();

  return {
    scene,
    camera,
    renderer,
    partGroups,
    setExploded,
    setAssembly,
    setLayerVisible,
    updateModelReadouts,
    resetView() {
      camera.position.set(5.2, 4.4, 6.8);
      orbit.target.set(0, 1.45, 0);
      orbit.update();
      requestRender();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      observer.disconnect();
      motionPreference.removeEventListener('change', requestRender);
      orbit.removeEventListener('change', requestRender);
      orbit.dispose();
      renderer.dispose();
      host.replaceChildren();
    },
  };
}

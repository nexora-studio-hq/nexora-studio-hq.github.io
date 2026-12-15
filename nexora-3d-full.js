/* NEXORA — Interactive 3×3 Black & Silver Rubik Cube
   Three.js renderer, independent cubies, face-layer turns, pointer orbit.
   Existing site features and card tilt are preserved. */
(async function () {
  "use strict";
  const canvas = document.getElementById("nx3d");
  if (!canvas) return;

  try {
    const THREE = await import("https://esm.sh/three@0.170.0");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(5.8, 4.5, 7.2);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const world = new THREE.Group();
    scene.add(world);

    scene.add(new THREE.HemisphereLight(0xdfe7f3, 0x090a0d, 1.45));
    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(4, 7, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(0xaebdce, 2.4);
    rim.position.set(-5, 2, -4); scene.add(rim);
    const top = new THREE.PointLight(0xffffff, 16, 18, 2);
    top.position.set(0, 6, 2); scene.add(top);

    const cubelets = [];
    const cubeGeometry = new THREE.BoxGeometry(0.965, 0.965, 0.965);
    const edgeGeometry = new THREE.EdgesGeometry(cubeGeometry);
    const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x9ca3ad, transparent: true, opacity: 0.32 });
    const faceColors = {
      px: 0x777e87, nx: 0x171a1f,
      py: 0xb9bec5, ny: 0x111317,
      pz: 0x555c65, nz: 0x24282e
    };
    const darkMaterial = () => new THREE.MeshStandardMaterial({
      color: 0x090b0e, metalness: 0.78, roughness: 0.29,
      envMapIntensity: 0.7
    });

    function faceMaterial(color, variation) {
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(color).multiplyScalar(variation),
        metalness: 0.72, roughness: 0.3,
        emissive: new THREE.Color(color).multiplyScalar(0.018)
      });
    }

    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          // BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z.
          const mats = [
            x === 1 ? faceMaterial(faceColors.px, 0.92) : darkMaterial(),
            x === -1 ? faceMaterial(faceColors.nx, 0.9) : darkMaterial(),
            y === 1 ? faceMaterial(faceColors.py, 1.0) : darkMaterial(),
            y === -1 ? faceMaterial(faceColors.ny, 0.9) : darkMaterial(),
            z === 1 ? faceMaterial(faceColors.pz, 1.0) : darkMaterial(),
            z === -1 ? faceMaterial(faceColors.nz, 0.95) : darkMaterial()
          ];
          const cubie = new THREE.Group();
          const mesh = new THREE.Mesh(cubeGeometry, mats);
          mesh.userData.cubie = cubie;
          cubie.add(mesh);
          const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
          cubie.add(edges);
          cubie.position.set(x * 1.005, y * 1.005, z * 1.005);
          cubie.userData.grid = { x, y, z };
          world.add(cubie);
          cubelets.push(cubie);
        }
      }
    }

    // Subtle floating studio shadow.
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.35, 64),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -2.05;
    shadow.scale.set(1.0, 0.48, 1);
    scene.add(shadow);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let width = 1, height = 1, activeTurn = false, turnPivot = null;
    let drag = null, orbiting = false, lastFrame = 0, raf = 0;
    let targetRotX = -0.42, targetRotY = 0.58;
    let autoRotate = !reducedMotion;
    world.rotation.set(targetRotX, targetRotY, 0);

    function resize() {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width); height = Math.max(1, rect.height);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = width < 620 ? 9.4 : 7.8;
      camera.updateProjectionMatrix();
      render();
    }

    function render() { renderer.render(scene, camera); }

    function animate(now) {
      raf = 0;
      const dt = Math.min(0.05, (now - (lastFrame || now)) / 1000);
      lastFrame = now;
      if (!activeTurn && !drag && autoRotate) targetRotY += dt * 0.16;
      if (!activeTurn && !orbiting) {
        world.rotation.x += (targetRotX - world.rotation.x) * 0.055;
        world.rotation.y += (targetRotY - world.rotation.y) * 0.055;
      }
      render();
      if (!document.hidden && !reducedMotion) raf = requestAnimationFrame(animate);
    }
    function start() {
      if (!reducedMotion && !raf && !document.hidden) raf = requestAnimationFrame(animate);
      else render();
    }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

    function getHit(event) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const meshes = cubelets.flatMap(c => c.children.filter(child => child.isMesh));
      const hit = raycaster.intersectObjects(meshes, false)[0];
      return hit || null;
    }

    function beginTurn(hit, dx, dy) {
      if (!hit || activeTurn) return false;
      const cubie = hit.object.parent;
      const localNormal = hit.face.normal.clone().applyQuaternion(cubie.quaternion);
      const abs = [Math.abs(localNormal.x), Math.abs(localNormal.y), Math.abs(localNormal.z)];
      const axisIndex = abs.indexOf(Math.max(...abs));
      const axisName = ["x", "y", "z"][axisIndex];
      const layer = Math.round(cubie.position[axisName]);
      const axis = new THREE.Vector3(axisIndex === 0 ? 1 : 0, axisIndex === 1 ? 1 : 0, axisIndex === 2 ? 1 : 0);
      const sign = (Math.abs(dx) > Math.abs(dy) ? dx : -dy) >= 0 ? 1 : -1;
      const selected = cubelets.filter(c => Math.round(c.position[axisName]) === layer);
      const pivot = new THREE.Group();
      world.add(pivot);
      selected.forEach(c => pivot.attach(c));
      activeTurn = true;
      turnPivot = pivot;
      const start = performance.now();
      const duration = reducedMotion ? 1 : 230;
      function step(now) {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        pivot.rotation.set(0, 0, 0);
        pivot.rotateOnAxis(axis, sign * Math.PI * 0.5 * eased);
        render();
        if (t < 1) requestAnimationFrame(step);
        else {
          const q = pivot.quaternion.clone();
          [...pivot.children].forEach(c => {
            c.position.applyQuaternion(q);
            c.quaternion.premultiply(q);
            world.add(c);
            c.position.set(
              Math.round(c.position.x * 1000) / 1000,
              Math.round(c.position.y * 1000) / 1000,
              Math.round(c.position.z * 1000) / 1000
            );
            c.userData.grid = { x: Math.round(c.position.x / 1.005), y: Math.round(c.position.y / 1.005), z: Math.round(c.position.z / 1.005) };
          });
          world.remove(pivot);
          turnPivot = null; activeTurn = false;
          render();
        }
      }
      requestAnimationFrame(step);
      return true;
    }

    canvas.addEventListener("pointerdown", event => {
      if (activeTurn) return;
      const hit = getHit(event);
      drag = { x: event.clientX, y: event.clientY, hit, moved: false };
      orbiting = !hit;
      canvas.setPointerCapture?.(event.pointerId);
      autoRotate = false;
    });
    canvas.addEventListener("pointerup", event => {
      if (!drag) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 18) {
        if (drag.hit) beginTurn(drag.hit, dx, dy);
        else {
          targetRotY += dx * 0.008;
          targetRotX += dy * 0.008;
          targetRotX = Math.max(-1.25, Math.min(1.25, targetRotX));
        }
      } else if (drag.hit) {
        // A short swipe is required to turn a layer; a tap simply selects the cube.
      }
      drag = null; orbiting = false;
      start();
    });
    canvas.addEventListener("pointercancel", () => { drag = null; orbiting = false; });
    canvas.addEventListener("pointermove", event => {
      if (!drag || drag.hit || activeTurn) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      targetRotY += dx * 0.0008;
      targetRotX += dy * 0.0008;
      targetRotX = Math.max(-1.25, Math.min(1.25, targetRotX));
      drag.x = event.clientX; drag.y = event.clientY;
      render();
    });
    canvas.addEventListener("dblclick", () => {
      if (activeTurn) return;
      targetRotX = -0.42; targetRotY = 0.58; autoRotate = true; start();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop(); else start();
    });
    window.addEventListener("resize", resize, { passive: true });

    // Preserve the existing subtle hover tilt on service and portfolio cards.
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (!reducedMotion && !coarse) {
      document.addEventListener("pointermove", event => {
        const card = event.target.closest && event.target.closest(".p-card,.service-card");
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = "perspective(1000px) rotateY(" + (x * 2).toFixed(2) + "deg) rotateX(" + (-y * 2).toFixed(2) + "deg) translateY(-2px)";
      }, { passive: true });
      document.addEventListener("pointerout", event => {
        const card = event.target.closest && event.target.closest(".p-card,.service-card");
        if (card && event.relatedTarget && !card.contains(event.relatedTarget)) card.style.transform = "";
      });
    }

    resize();
    start();
    console.info("[NEXORA 3D] Interactive 3×3 Rubik cube ready.");
  } catch (error) {
    console.error("[NEXORA 3D] Could not initialize the interactive cube:", error);
    canvas.style.opacity = "0.12";
  }
})();
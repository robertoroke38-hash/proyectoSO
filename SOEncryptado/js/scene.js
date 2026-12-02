/* BLOQUE 01 · DEPENDENCIA Y RESPONSABILIDAD DEL MÓDULO
   Importa Three.js r182, distribuido con licencia MIT. La escena es decorativa y expone controles de pausa y liberación de recursos a app.js. */
import * as THREE from "../vendor/three/three.module.min.js";

/** Crea la escena en el canvas recibido y devuelve setPaused() y dispose().
    Todos los materiales y geometrías se generan localmente; la operación AES no depende del render. */
export function createSecurityScene(shell, canvas, initiallyPaused = false) {
    /* BLOQUE 02 · RENDERIZADOR Y CÁMARA
       Configura transparencia, color y perspectiva. Limita la densidad de píxeles para controlar el coste en dispositivos de alta resolución. */
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    camera.position.set(0, 0.15, 5.8);
    camera.lookAt(0, 0, 0);

    /* BLOQUE 03 · ENTORNO PARA LOS REFLEJOS
       Genera paneles luminosos y los transforma en un mapa de entorno para el cristal. Las geometrías auxiliares se liberan después. */
    const environmentScene = new THREE.Scene();
    environmentScene.background = new THREE.Color(0x202341);
    const panels = [
        { color: 0xf1eaff, scale: [4, 5], position: [3, 2, 4], strength: 3 },
        { color: 0x8b78e9, scale: [3, 6], position: [-4, 1, 2], strength: 2 },
        { color: 0x7caaf4, scale: [5, 2], position: [0, 5, -2], strength: 2 },
    ];
    for (const panel of panels) {
        const mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(...panel.scale),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(panel.color).multiplyScalar(panel.strength), side: THREE.DoubleSide }),
        );
        mesh.position.set(...panel.position);
        mesh.lookAt(0, 0, 0);
        environmentScene.add(mesh);
    }
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromScene(environmentScene, 0.03);
    scene.environment = environment.texture;
    pmrem.dispose();
    environmentScene.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });

    /* BLOQUE 04 · ILUMINACIÓN DE LA ESCENA
       Combina luz principal, bordes azul y violeta y relleno ambiental para definir el volumen. */
    const keyLight = new THREE.DirectionalLight(0xedeaff, 3.5);
    keyLight.position.set(3, 4, 5);
    const rimLight = new THREE.PointLight(0x759bff, 12, 12);
    rimLight.position.set(-2.5, 1, 2.5);
    const violetLight = new THREE.PointLight(0x9b78e7, 5, 10);
    violetLight.position.set(2, -1, 2);
    scene.add(keyLight, rimLight, violetLight, new THREE.AmbientLight(0xbcb6e5, 0.8));

    /* BLOQUE 05 · GEOMETRÍA Y MATERIAL DEL CRISTAL
       Agrupa el núcleo y construye su contorno redondeado mediante extrusión. El material físico define transmisión, grosor, refracción y acabado. */
    const assembly = new THREE.Group();
    const core = new THREE.Group();
    core.rotation.set(0.16, -0.42, 0.12);
    assembly.add(core);
    scene.add(assembly);

    const outline = new THREE.Shape();
    const half = 0.76;
    const radius = 0.2;
    outline.moveTo(-half + radius, -half);
    outline.lineTo(half - radius, -half);
    outline.quadraticCurveTo(half, -half, half, -half + radius);
    outline.lineTo(half, half - radius);
    outline.quadraticCurveTo(half, half, half - radius, half);
    outline.lineTo(-half + radius, half);
    outline.quadraticCurveTo(-half, half, -half, half - radius);
    outline.lineTo(-half, -half + radius);
    outline.quadraticCurveTo(-half, -half, -half + radius, -half);
    const glassGeometry = new THREE.ExtrudeGeometry(outline, { depth: 0.76, steps: 1, bevelEnabled: true, bevelSegments: 4, bevelSize: 0.065, bevelThickness: 0.065, curveSegments: 8 });
    glassGeometry.center();
    const glass = new THREE.Mesh(glassGeometry, new THREE.MeshPhysicalMaterial({
        color: 0xc2c8ff, roughness: 0.075, metalness: 0.04,
        transmission: 0.94, thickness: 1.05, ior: 1.45,
        clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.25,
    }));
    core.add(glass);
    core.add(new THREE.LineSegments(new THREE.EdgesGeometry(glassGeometry, 32), new THREE.LineBasicMaterial({ color: 0xd5c6ff, transparent: true, opacity: 0.28 })));

    /* BLOQUE 06 · NÚCLEO INTERIOR Y CERRADURA
       Añade las piezas geométricas que hacen reconocible el símbolo de privacidad, usando materiales compartidos. */
    const innerCube = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.5), new THREE.MeshStandardMaterial({ color: 0x302e69, roughness: 0.28, metalness: 0.65 }));
    innerCube.rotation.z = Math.PI / 4;
    innerCube.position.z = -0.07;
    core.add(innerCube);
    const lockMaterial = new THREE.MeshStandardMaterial({ color: 0xe8e0ff, emissive: 0x62529d, emissiveIntensity: 0.4, metalness: 0.55, roughness: 0.22 });
    const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.29, 0.07), lockMaterial);
    lockBody.position.set(0, -0.1, 0.55);
    core.add(lockBody);
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.027, 8, 28, Math.PI), lockMaterial);
    shackle.position.set(0, 0.045, 0.55);
    core.add(shackle);
    const keyhole = new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), new THREE.MeshBasicMaterial({ color: 0x161b40 }));
    keyhole.position.set(0, -0.1, 0.59);
    core.add(keyhole);

    /* BLOQUE 07 · ÓRBITAS Y MARCADORES
       Crea anillos en planos distintos y marcadores que permiten percibir la profundidad y el giro. */
    const orbitA = new THREE.Group();
    const orbitB = new THREE.Group();
    orbitA.rotation.set(1.03, 0.2, -0.32);
    orbitB.rotation.set(0.72, -0.45, 0.6);
    const orbitMaterial = new THREE.MeshBasicMaterial({ color: 0x91adff, transparent: true, opacity: 0.55 });
    orbitA.add(new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.009, 6, 100), orbitMaterial));
    orbitB.add(new THREE.Mesh(new THREE.TorusGeometry(1.63, 0.005, 6, 100), new THREE.MeshBasicMaterial({ color: 0xb59be8, transparent: true, opacity: 0.42 })));
    for (let index = 0; index < 4; index++) {
        const angle = index * Math.PI / 2;
        const marker = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.028, 0.025), new THREE.MeshBasicMaterial({ color: index === 0 ? 0xeee8ff : 0x9a99e3 }));
        marker.position.set(Math.cos(angle) * 1.38, Math.sin(angle) * 1.38, 0);
        marker.rotation.z = angle;
        orbitA.add(marker);
    }
    assembly.add(orbitA, orbitB);

    /* BLOQUE 08 · TRAYECTORIA Y PUNTOS DE DATOS
       Genera una línea discontinua y 28 puntos con posiciones calculadas, manteniendo los detalles dentro de la escena. */
    const trackPoints = Array.from({ length: 81 }, (_, index) => {
        const angle = index / 80 * Math.PI * 2;
        return new THREE.Vector3(Math.cos(angle) * 1.73, Math.sin(angle) * 1.73, 0);
    });
    const dataTrack = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(trackPoints),
        new THREE.LineDashedMaterial({ color: 0xb7a7ef, dashSize: 0.025, gapSize: 0.1, transparent: true, opacity: 0.4 }),
    );
    dataTrack.computeLineDistances();
    dataTrack.rotation.set(1.16, -0.18, 0);
    assembly.add(dataTrack);

    const pointPositions = [];
    const pointColors = [];
    for (let index = 0; index < 28; index++) {
        const angle = index / 28 * Math.PI * 2;
        const distance = 1.58 + index % 5 * 0.055;
        pointPositions.push(Math.cos(angle) * distance, Math.sin(index * 2.17) * 0.8, Math.sin(angle) * distance);
        const color = new THREE.Color(index % 2 ? 0xa68adc : 0x83aaff);
        pointColors.push(color.r, color.g, color.b);
    }
    const pointGeometry = new THREE.BufferGeometry();
    pointGeometry.setAttribute("position", new THREE.Float32BufferAttribute(pointPositions, 3));
    pointGeometry.setAttribute("color", new THREE.Float32BufferAttribute(pointColors, 3));
    const dataPoints = new THREE.Points(pointGeometry, new THREE.PointsMaterial({ size: 0.025, vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false }));
    assembly.add(dataPoints);

    /* BLOQUE 09 · ESTADO Y CICLO DE ANIMACIÓN
       Interpola la posición del cursor y actualiza los giros con el tiempo transcurrido. El ciclo se limita a unos 40 cuadros por segundo y se detiene si no es visible. */
    const target = new THREE.Vector2();
    const pointer = new THREE.Vector2();
    let paused = initiallyPaused;
    let inView = true;
    let lostContext = false;
    let frame = 0;
    let previousTime = 0;
    let elapsed = 0;

    function render() { renderer.render(scene, camera); }
    function canAnimate() { return !paused && inView && !document.hidden && !lostContext; }
    function tick(now) {
        frame = 0;
        if (!canAnimate()) return;
        if (now - previousTime < 25) { frame = requestAnimationFrame(tick); return; }
        const delta = Math.min((now - (previousTime || now)) / 1000, 0.05);
        previousTime = now;
        elapsed += delta;
        pointer.lerp(target, 1 - Math.exp(-delta * 5));
        assembly.rotation.y = pointer.x * 0.28;
        assembly.rotation.x = -pointer.y * 0.13;
        core.position.y = Math.sin(elapsed * 0.8) * 0.055;
        core.rotation.y = -0.42 + Math.sin(elapsed * 0.3) * 0.1;
        orbitA.rotation.z = -0.32 + elapsed * 0.16;
        orbitB.rotation.z = 0.6 - elapsed * 0.09;
        dataTrack.rotation.z = -elapsed * 0.05;
        dataPoints.rotation.y = elapsed * 0.04;
        rimLight.position.x = -2.5 + pointer.x;
        shell.style.setProperty("--inclinacion-x", `${pointer.x * 8}deg`);
        shell.style.setProperty("--inclinacion-y", `${pointer.y * 3}deg`);
        render();
        frame = requestAnimationFrame(tick);
    }
    function syncAnimation() {
        cancelAnimationFrame(frame);
        frame = 0;
        previousTime = 0;
        if (canAnimate()) frame = requestAnimationFrame(tick);
    }
    /* BLOQUE 10 · TAMAÑO Y RESPUESTA AL CURSOR
       Ajusta la cámara al contenedor y convierte el cursor en coordenadas normalizadas, con límites para evitar movimientos excesivos. */
    function resize() {
        const { width, height } = shell.getBoundingClientRect();
        if (!width || !height || lostContext) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        render();
    }
    function onPointerMove(event) {
        if (paused || !inView || event.pointerType === "touch") return;
        const rect = shell.getBoundingClientRect();
        target.set(
            THREE.MathUtils.clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1),
            THREE.MathUtils.clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1),
        );
    }
    /* BLOQUE 11 · OBSERVADORES Y RECUPERACIÓN DE WEBGL
       Vigila tamaño, visibilidad y contexto gráfico. Si se pierde el contexto, muestra la alternativa CSS sin bloquear el formulario. */
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(shell);
    const visibilityObserver = new IntersectionObserver(entries => { inView = entries[0].isIntersecting; syncAnimation(); });
    visibilityObserver.observe(shell);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", syncAnimation);
    canvas.addEventListener("webglcontextlost", event => {
        event.preventDefault();
        lostContext = true;
        shell.dataset.ready = "false";
        canvas.hidden = true;
        syncAnimation();
    });
    canvas.addEventListener("webglcontextrestored", () => {
        lostContext = false;
        canvas.hidden = false;
        resize();
        shell.dataset.ready = "true";
        syncAnimation();
    });

    /* BLOQUE 12 · ARRANQUE Y CONTROL DESDE LA APLICACIÓN
       Dibuja el primer cuadro y devuelve la interfaz de control. dispose desconecta observadores y libera geometrías, materiales y renderizador. */
    resize();
    shell.dataset.ready = "true";
    syncAnimation();
    return {
        setPaused(value) { paused = value; syncAnimation(); },
        dispose() {
            cancelAnimationFrame(frame);
            resizeObserver.disconnect();
            visibilityObserver.disconnect();
            window.removeEventListener("pointermove", onPointerMove);
            document.removeEventListener("visibilitychange", syncAnimation);
            const geometries = new Set();
            const materials = new Set();
            scene.traverse(object => { if (object.geometry) geometries.add(object.geometry); if (object.material) materials.add(object.material); });
            geometries.forEach(geometry => geometry.dispose());
            materials.forEach(material => material.dispose());
            environment.dispose();
            renderer.dispose();
        },
    };
}

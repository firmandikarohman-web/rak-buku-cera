/**
 * Animasi Kupu-Kupu 3D Realistis Mengikuti Kursor (Three.js + animated_butterfly.glb)
 * Menggantikan efek kursor kupu-kupu 2D canvas sebelumnya.
 * Kursor panah standar browser tetap terlihat dan berfungsi normal.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

(function () {
    'use strict';

    const CANVAS_ID = 'butterfly3DCursorCanvas';
    if (document.getElementById(CANVAS_ID)) return;

    const MODEL_URL = new URL('./animated_butterfly.glb', import.meta.url).href;

    const wrapAngle = (angle) => {
        while (angle > Math.PI) angle -= Math.PI * 2;
        while (angle < -Math.PI) angle += Math.PI * 2;
        return angle;
    };

    const init = () => {
        if (document.getElementById(CANVAS_ID)) return;

        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({
                antialias: true,
                alpha: true,
                powerPreference: 'high-performance'
            });
        } catch (err) {
            console.warn('WebGL tidak tersedia untuk animasi kupu-kupu 3D:', err);
            return;
        }

        const canvas = renderer.domElement;
        canvas.id = CANVAS_ID;
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.position = 'fixed';
        canvas.style.inset = '0';
        canvas.style.width = '100vw';
        canvas.style.height = '100vh';
        canvas.style.display = 'block';
        canvas.style.pointerEvents = 'none';
        canvas.style.zIndex = '9999';
        canvas.style.opacity = '0';
        canvas.style.transition = 'opacity 0.45s ease';
        document.body.appendChild(canvas);

        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        const scene = new THREE.Scene();

        // Pencahayaan realistis: RoomEnvironment + HemisphereLight + DirectionalLight
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTexture;
        pmremGenerator.dispose();

        const hemiLight = new THREE.HemisphereLight(0xffffff, 0xfde2e4, 0.85);
        hemiLight.position.set(0, 10, 6);
        scene.add(hemiLight);

        const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.45);
        keyLight.position.set(4, 6, 10);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0xc7d2fe, 0.6);
        rimLight.position.set(-5, -4, 6);
        scene.add(rimLight);

        // Kamera perspektif menghadap bidang layar XY
        const FOV = 45;
        const CAM_Z = 10;
        const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 100);
        camera.position.set(0, 0, CAM_Z);
        camera.lookAt(0, 0, 0);

        let viewWidth = window.innerWidth;
        let viewHeight = window.innerHeight;
        let worldHeight = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;
        let worldWidth = worldHeight * (viewWidth / viewHeight);
        let unitsPerPx = worldHeight / viewHeight;

        const screenToWorld = (clientX, clientY) => ({
            x: (clientX / viewWidth - 0.5) * worldWidth,
            y: -(clientY / viewHeight - 0.5) * worldHeight
        });

        // Root untuk posisi & orientasi terbang (heading, banking, pitch)
        const butterflyRoot = new THREE.Group();
        butterflyRoot.rotation.order = 'ZYX';
        scene.add(butterflyRoot);

        // Pivot dalam untuk koreksi orientasi native animated_butterfly.glb (+Z kepala, +Y punggung)
        const modelPivot = new THREE.Group();
        modelPivot.rotation.order = 'ZYX';
        modelPivot.rotation.set(Math.PI / 2, 0, Math.PI);
        butterflyRoot.add(modelPivot);

        let mixer = null;
        let modelLoaded = false;
        let nativeMaxDim = 2.48;
        let hasMoved = false;
        let cursorInside = true;

        const applyResponsiveSize = () => {
            const desiredPx = viewWidth <= 768 ? 50 : 62;
            const scale = (desiredPx * unitsPerPx) / nativeMaxDim;
            modelPivot.scale.setScalar(scale);
        };

        const handleResize = () => {
            viewWidth = Math.max(window.innerWidth, 1);
            viewHeight = Math.max(window.innerHeight, 1);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            renderer.setSize(viewWidth, viewHeight, false);

            camera.aspect = viewWidth / viewHeight;
            camera.updateProjectionMatrix();

            worldHeight = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;
            worldWidth = worldHeight * camera.aspect;
            unitsPerPx = worldHeight / viewHeight;

            if (modelLoaded) {
                applyResponsiveSize();
            }
        };

        handleResize();
        window.addEventListener('resize', handleResize);

        // State gerak kupu-kupu
        const targetPos = new THREE.Vector2(0, 0);
        const currentPos = new THREE.Vector2(0, 0);
        const prevPos = new THREE.Vector2(0, 0);

        let heading = 0;
        let bank = 0;
        let pitch = 0.18;
        let currentTimeScale = 0.95;

        const syncVisibility = () => {
            canvas.style.opacity = (hasMoved && modelLoaded && cursorInside) ? '1' : '0';
        };

        const updatePointer = (clientX, clientY) => {
            const world = screenToWorld(clientX, clientY);
            // Offset halus agar tidak persis menutupi titik klik kursor
            targetPos.set(world.x + 14 * unitsPerPx, world.y - 10 * unitsPerPx);
            if (!hasMoved) {
                hasMoved = true;
                currentPos.set(targetPos.x - 120 * unitsPerPx, targetPos.y - 60 * unitsPerPx);
                prevPos.copy(currentPos);
            }
            cursorInside = true;
            syncVisibility();
        };

        window.addEventListener('mousemove', (e) => {
            updatePointer(e.clientX, e.clientY);
        }, { passive: true });

        window.addEventListener('touchstart', (e) => {
            if (e.touches && e.touches[0]) {
                updatePointer(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        window.addEventListener('touchmove', (e) => {
            if (e.touches && e.touches[0]) {
                updatePointer(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        document.addEventListener('mouseleave', () => {
            cursorInside = false;
            syncVisibility();
        });

        document.addEventListener('mouseenter', () => {
            cursorInside = true;
            syncVisibility();
        });

        // Muat model 3D animated_butterfly.glb
        const loader = new GLTFLoader();
        loader.load(
            MODEL_URL,
            (gltf) => {
                const model = gltf.scene;

                // Pastikan material sayap dirender dua sisi & tidak terpotong frustum
                model.traverse((child) => {
                    if (child.isMesh) {
                        child.frustumCulled = false;
                        const materials = Array.isArray(child.material) ? child.material : [child.material];
                        materials.forEach((mat) => {
                            if (!mat) return;
                            mat.side = THREE.DoubleSide;
                            if ('envMapIntensity' in mat) {
                                mat.envMapIntensity = 1.1;
                            }
                            mat.needsUpdate = true;
                        });
                    }
                });

                // Pusatkan model agar rotasi & banking seimbang tepat di tengah tubuh
                const box = new THREE.Box3().setFromObject(model);
                const center = box.getCenter(new THREE.Vector3());
                const size = box.getSize(new THREE.Vector3());
                model.position.sub(center);

                nativeMaxDim = Math.max(size.x, size.y, size.z, 0.001);
                modelPivot.add(model);
                applyResponsiveSize();

                // Jalankan animasi kepakan sayap bawaan
                if (gltf.animations && gltf.animations.length > 0) {
                    mixer = new THREE.AnimationMixer(model);
                    const flyingClip =
                        gltf.animations.find((clip) => /fly|flap|wing/i.test(clip.name)) ||
                        gltf.animations[0];
                    const action = mixer.clipAction(flyingClip);
                    action.setLoop(THREE.LoopRepeat, Infinity);
                    action.play();
                    mixer.timeScale = currentTimeScale;
                }

                modelLoaded = true;
                syncVisibility();
            },
            undefined,
            (error) => {
                console.error('Gagal memuat model animated_butterfly.glb:', error);
            }
        );

        // Loop animasi utama
        const clock = new THREE.Clock();
        let elapsed = 0;

        const animate = () => {
            requestAnimationFrame(animate);

            const dt = Math.min(clock.getDelta(), 0.05);
            elapsed += dt;

            if (!modelLoaded || !hasMoved) return;

            // Interpolasi halus (lerp eksponensial independen frame rate)
            const followAlpha = 1 - Math.exp(-4.8 * dt);
            prevPos.copy(currentPos);
            currentPos.lerp(targetPos, followAlpha);

            const vx = dt > 0.0001 ? (currentPos.x - prevPos.x) / dt : 0;
            const vy = dt > 0.0001 ? (currentPos.y - prevPos.y) / dt : 0;
            const speed = Math.hypot(vx, vy);
            const distToTarget = currentPos.distanceTo(targetPos);

            // Faktor diam untuk efek hovering sinusoidal lembut saat kursor berhenti
            const idleFactor = THREE.MathUtils.clamp(1 - speed / 2.2, 0.15, 1);
            const hoverX = Math.sin(elapsed * 1.35) * 0.06 * idleFactor;
            const hoverY = Math.sin(elapsed * 2.35) * 0.11 * idleFactor;
            const hoverZ = Math.cos(elapsed * 1.8) * 0.16 * idleFactor;

            // Arahkan kepala ke tujuan gerakan kursor
            let turnDelta = 0;
            if (speed > 0.12 || distToTarget > 0.08) {
                const dirX = speed > 0.12 ? vx : targetPos.x - currentPos.x;
                const dirY = speed > 0.12 ? vy : targetPos.y - currentPos.y;
                const targetHeading = Math.atan2(dirY, dirX) - Math.PI / 2;
                turnDelta = wrapAngle(targetHeading - heading);
                const turnAlpha = 1 - Math.exp(-7.5 * dt);
                heading += turnDelta * turnAlpha;
            }

            // Banking miring kiri/kanan saat berbelok tajam
            const targetBank = THREE.MathUtils.clamp(-turnDelta * 0.55, -0.68, 0.68);
            const bankAlpha = 1 - Math.exp(-6.5 * dt);
            bank += (targetBank - bank) * bankAlpha;

            // Pitch anggukan lembut saat naik/turun + kemiringan 3D dasar agar sayap terlihat berdimensi
            const basePitch = 0.2 + Math.sin(elapsed * 2.35) * 0.05 * idleFactor;
            const targetPitch = THREE.MathUtils.clamp(basePitch + vy * 0.045, -0.35, 0.55);
            const pitchAlpha = 1 - Math.exp(-5.5 * dt);
            pitch += (targetPitch - pitch) * pitchAlpha;

            // Kecepatan kepakan sayap dinamis mengikuti kecepatan mengejar kursor
            const speedNorm = THREE.MathUtils.clamp(speed / 7.5, 0, 1);
            const targetTimeScale = THREE.MathUtils.lerp(0.75, 2.5, speedNorm);
            const scaleAlpha = 1 - Math.exp(-4.0 * dt);
            currentTimeScale += (targetTimeScale - currentTimeScale) * scaleAlpha;

            butterflyRoot.position.set(currentPos.x + hoverX, currentPos.y + hoverY, hoverZ);
            butterflyRoot.rotation.set(pitch, bank, heading);

            if (mixer) {
                mixer.timeScale = currentTimeScale;
                mixer.update(dt);
            }

            renderer.render(scene, camera);
        };

        requestAnimationFrame(animate);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

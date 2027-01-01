(function () {
    'use strict';

    if (document.getElementById('butterflyCursorCanvas')) return;

    const init = () => {
        if (document.getElementById('butterflyCursorCanvas')) return;

        const canvas = document.createElement('canvas');
        canvas.id = 'butterflyCursorCanvas';
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.position = 'fixed';
        canvas.style.top = '0';
        canvas.style.left = '0';
        canvas.style.width = '100vw';
        canvas.style.height = '100vh';
        canvas.style.pointerEvents = 'none';
        canvas.style.zIndex = '9999';
        canvas.style.opacity = '0';
        canvas.style.transition = 'opacity 0.4s ease';
        document.body.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = 0;
        let height = 0;
        let dpr = 1;

        function resizeCanvas() {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);

        let mouseX = width / 2;
        let mouseY = height / 2;
        let hasMoved = false;

        class Butterfly {
            constructor(x, y) {
                this.x = x;
                this.y = y;
                this.vx = 0;
                this.vy = 0;
                this.angle = 0;
                this.size = 25;
                this.scale = 0.65;
                this.flapTime = 0;
                this.color = '#f472b6'; // Pink (taman_nektar.html)
                this.wingColor2 = '#a21caf'; // Purple (taman_nektar.html)
            }

            update() {
                // Pergerakan mulus menuju kursor
                const dx = mouseX - this.x;
                const dy = mouseY - this.y;

                this.vx += (dx * 0.05 - this.vx) * 0.1;
                this.vy += (dy * 0.05 - this.vy) * 0.1;

                this.x += this.vx;
                this.y += this.vy;

                // Hitung sudut rotasi berdasarkan kecepatan
                if (Math.abs(this.vx) > 0.1 || Math.abs(this.vy) > 0.1) {
                    const targetAngle = Math.atan2(this.vy, this.vx) + Math.PI / 2;
                    let diff = targetAngle - this.angle;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    while (diff > Math.PI) diff -= Math.PI * 2;
                    this.angle += diff * 0.1;
                }

                // Kecepatan kepakan sayap dipengaruhi pergerakan
                const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
                this.flapTime += 0.1 + speed * 0.02;

                // Batas layar
                const pad = this.size * this.scale;
                this.x = Math.max(pad, Math.min(width - pad, this.x));
                this.y = Math.max(pad, Math.min(height - pad, this.y));
            }

            draw(context) {
                context.save();
                context.translate(this.x, this.y);
                context.rotate(this.angle);
                context.scale(this.scale, this.scale);

                // Animasi mengepak
                const flap = Math.sin(this.flapTime);
                const wingScale = 0.3 + 0.7 * Math.abs(flap);

                context.save();
                context.scale(wingScale, 1);

                // Sayap Kiri Atas
                context.fillStyle = this.color;
                context.beginPath();
                context.ellipse(-15, -10, 20, 25, -Math.PI / 6, 0, Math.PI * 2);
                context.fill();
                context.strokeStyle = '#fff';
                context.lineWidth = 2;
                context.stroke();

                // Sayap Kiri Bawah
                context.fillStyle = this.wingColor2;
                context.beginPath();
                context.ellipse(-12, 12, 15, 20, Math.PI / 6, 0, Math.PI * 2);
                context.fill();

                // Sayap Kanan Atas
                context.fillStyle = this.color;
                context.beginPath();
                context.ellipse(15, -10, 20, 25, Math.PI / 6, 0, Math.PI * 2);
                context.fill();
                context.stroke();

                // Sayap Kanan Bawah
                context.fillStyle = this.wingColor2;
                context.beginPath();
                context.ellipse(12, 12, 15, 20, -Math.PI / 6, 0, Math.PI * 2);
                context.fill();

                context.restore();

                // Antena
                context.strokeStyle = '#333';
                context.lineWidth = 2;
                context.beginPath();
                context.moveTo(-2, -15);
                context.quadraticCurveTo(-10, -25, -15, -20);
                context.moveTo(2, -15);
                context.quadraticCurveTo(10, -25, 15, -20);
                context.stroke();

                // Badan
                context.fillStyle = '#333';
                context.beginPath();
                context.ellipse(0, 0, 5, 18, 0, 0, Math.PI * 2);
                context.fill();

                context.restore();
            }
        }

        const butterfly = new Butterfly(width / 2, height / 2);

        const revealButterfly = (x, y) => {
            mouseX = x;
            mouseY = y;
            if (!hasMoved) {
                hasMoved = true;
                butterfly.x = x;
                butterfly.y = y;
                canvas.style.opacity = '1';
            }
        };

        window.addEventListener('mousemove', (e) => {
            revealButterfly(e.clientX, e.clientY);
        }, { passive: true });

        window.addEventListener('touchstart', (e) => {
            if (e.touches && e.touches[0]) {
                revealButterfly(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        window.addEventListener('touchmove', (e) => {
            if (e.touches && e.touches[0]) {
                revealButterfly(e.touches[0].clientX, e.touches[0].clientY);
            }
        }, { passive: true });

        document.addEventListener('mouseleave', () => {
            if (hasMoved) canvas.style.opacity = '0';
        });

        document.addEventListener('mouseenter', () => {
            if (hasMoved) canvas.style.opacity = '1';
        });

        function animate() {
            ctx.clearRect(0, 0, width, height);
            if (hasMoved) {
                butterfly.update();
                butterfly.draw(ctx);
            }
            requestAnimationFrame(animate);
        }

        requestAnimationFrame(animate);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

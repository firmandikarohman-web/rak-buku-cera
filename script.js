document.addEventListener("DOMContentLoaded", () => {

    // --- 1. Mobile Menu Toggle ---
    const menuBtn = document.querySelector('.mobile-menu-btn');
    const navLinksContainer = document.querySelector('.nav-links');
    const navItems = document.querySelectorAll('.nav-links a');

    menuBtn.addEventListener('click', () => {
        navLinksContainer.classList.toggle('active');
        if (navLinksContainer.classList.contains('active')) {
            menuBtn.innerHTML = '<i data-feather="x"></i>';
        } else {
            menuBtn.innerHTML = '<i data-feather="menu"></i>';
        }
        feather.replace();
    });

    // Close menu when a link is clicked
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            if (navLinksContainer.classList.contains('active')) {
                navLinksContainer.classList.remove('active');
                menuBtn.innerHTML = '<i data-feather="menu"></i>';
                feather.replace();
            }

            // Clear search when navigating so hidden sections reappear
            const searchInput = document.getElementById('searchInput');
            if (searchInput && searchInput.value !== '') {
                searchInput.value = '';
                searchInput.dispatchEvent(new Event('input'));
            }
        });
    });


    // --- 2. Parallax Blobs ---
    const blobWrapper = document.getElementById('blobWrapper');
    let rafId;

    window.addEventListener('scroll', () => {
        if (blobWrapper && window.innerWidth > 768) {
            // Use requestAnimationFrame for smoother performance
            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                const scrolled = window.scrollY;
                // Sangat lambat dan halus
                blobWrapper.style.transform = `translateY(${scrolled * 0.15}px)`;
            });
        }
    });

    // --- 3. Enhanced Reveal Animation (Intersection Observer) ---
    const revealElements = document.querySelectorAll('.reveal-stagger');

    const revealObserver = new IntersectionObserver((entries) => {
        const isMobile = window.innerWidth <= 768;

        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('in-view');
            } else {
                // Biarkan elemen tetap terlihat di ponsel setelah muncul pertama kali
                // Ini mencegah glitch di mana h2 atau teks lain tertutup saat mengeklik card
                if (!isMobile) {
                    entry.target.classList.remove('in-view');
                }
            }
        });
    }, {
        root: null,
        threshold: 0.1,
        rootMargin: "0px 0px -100px 0px"
    });

    const progressObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const fill = entry.target;
                fill.style.width = fill.getAttribute('data-progress') + '%';
            }
        });
    }, {
        root: null,
        threshold: 0.1
    });

    revealElements.forEach((el) => {
        // Otomatisasi stagger delay berdasarkan posisi dalam grup
        if (el.parentElement.classList.contains('fluid-icons') ||
            el.parentElement.classList.contains('bento-grid') ||
            el.parentElement.classList.contains('minimal-book-list') ||
            el.parentElement.classList.contains('gallery-grid') ||
            el.parentElement.classList.contains('bookshelf-grid')) {
            const index = Array.from(el.parentElement.children).indexOf(el);
            el.style.transitionDelay = `${index * 0.1}s`;
        }

        revealObserver.observe(el);
    });

    // Trigger hero animation immediately since it's above fold
    setTimeout(() => {
        const heroElements = document.querySelectorAll('#home .reveal-stagger');
        heroElements.forEach(el => el.classList.add('in-view'));

        if (window.innerWidth > 1024) {
            const splitElements = document.querySelectorAll('.desktop-split .reveal-stagger');
            splitElements.forEach(el => el.classList.add('in-view'));
        } else {
            const tagline = document.querySelectorAll('#home-desc .reveal-stagger');
            tagline.forEach(el => el.classList.add('in-view'));
        }
    }, 100);


    // --- 4. Magnetic Hover Effect ---
    const initMagneticEffects = () => {
        if (window.matchMedia("(pointer: fine)").matches) {
            const magneticElements = document.querySelectorAll('.magnetic, .magnetic-row');

            magneticElements.forEach(elem => {
                // Remove existing listener if any to avoid duplicates
                elem.removeEventListener('mousemove', handleMagneticMove);
                elem.removeEventListener('mouseleave', handleMagneticLeave);

                elem.addEventListener('mousemove', handleMagneticMove);
                elem.addEventListener('mouseleave', handleMagneticLeave);
            });
        }
    };

    function handleMagneticMove(e) {
        const rect = this.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        const strength = this.classList.contains('magnetic-row') ? 0.05 : 0.3;
        const deltaX = (x - centerX) * strength;
        const deltaY = (y - centerY) * strength;

        let scale = this.classList.contains('fluid-icon') ? 1.1 : 1.0;
        this.style.transform = `translate(${deltaX}px, ${deltaY}px) scale(${scale})`;
    }

    function handleMagneticLeave() {
        this.style.transform = ``;
    }

    initMagneticEffects();

    // --- 5. Sticky Nav Background on Scroll ---
    const nav = document.querySelector('.sticky-nav');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            nav.classList.add('scrolled');
        } else {
            nav.classList.remove('scrolled');
        }
    });

    // --- 6. Scroll Spy ---
    const spyOrder = ['home', 'list-buku', 'gallery', 'about', 'blog', 'games', 'contact'];
    window.addEventListener('scroll', () => {
        let current = 'home';
        const scrollPos = window.scrollY;

        if (scrollPos > 220) {
            for (const id of spyOrder) {
                const section = document.getElementById(id);
                if (!section || section.style.display === 'none') continue;
                const rect = section.getBoundingClientRect();
                if (rect.top <= 220) {
                    current = id;
                }
            }
        }

        navItems.forEach(item => {
            item.classList.remove('active');
            if (item.getAttribute('href') === `#${current}`) {
                item.classList.add('active');
            }
        });
    }, { passive: true });

    // --- 7. Dynamic Data Connection ---
    // --- 7. Reusable Carousel Handler ---
    class CarouselHandler {
        constructor(containerId, data, renderItemFn, autoSlideMs = 0) {
            this.container = document.getElementById(containerId);
            if (!this.container) return;
            this.wrapper = this.container.parentElement;
            this.data = data;
            this.renderItemFn = renderItemFn;
            this.autoSlideMs = autoSlideMs;
            this.currentIndex = 0;
            this.interval = null;
            this.init();
        }

        init() {
            this.render();
            if (this.autoSlideMs > 0) {
                this.startAutoSlide();
                this.setupHoverPause();
            }
            this.setupNavigation();
        }

        render() {
            this.container.innerHTML = this.data.map((item, index) => this.renderItemFn(item, index)).join('');
            feather.replace();
        }

        startAutoSlide() {
            if (this.interval) clearInterval(this.interval);
            if (this.autoSlideMs > 0) {
                this.interval = setInterval(() => this.next(), this.autoSlideMs);
            }
        }

        next() {
            this.currentIndex = (this.currentIndex + 1) % this.data.length;
            this.updateSlider();
        }

        prev() {
            this.currentIndex = (this.currentIndex - 1 + this.data.length) % this.data.length;
            this.updateSlider();
        }

        updateSlider() {
            this.container.style.transform = `translateX(-${this.currentIndex * 100}%)`;
        }

        setupNavigation() {
            const prevBtn = this.wrapper.querySelector('.nav-btn.prev');
            const nextBtn = this.wrapper.querySelector('.nav-btn.next');

            if (prevBtn) {
                prevBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.prev();
                    this.startAutoSlide();
                });
            }

            if (nextBtn) {
                nextBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.next();
                    this.startAutoSlide();
                });
            }
        }

        setupHoverPause() {
            if (this.autoSlideMs > 0) {
                this.wrapper.addEventListener('mouseenter', () => clearInterval(this.interval));
                this.wrapper.addEventListener('mouseleave', () => this.startAutoSlide());
            }
        }
    }

    // --- 8. Dynamic Data Connection ---
    let globalData = null;
    let allBooks = [];
    let bookStackSlider = null;

    const getStatusMeta = (book) => {
        const progress = Number(book.progress) || 0;
        let label = (book.status || '').trim();
        if (!label) {
            if (progress >= 100) label = 'Completed';
            else if (progress > 0) label = 'Reading';
            else label = 'Unread';
        }
        const lower = label.toLowerCase();
        let cls = 'reading';
        if (lower === 'completed') cls = 'completed';
        else if (lower === 'unread' || lower === 'target') cls = 'unread';
        return { label, cls, progress };
    };

    const combineAllBooks = (data) => {
        const seen = new Set();
        const combined = [];
        const sources = [data.currentlyReading, data.readingList, data.targetList];

        sources.forEach((list) => {
            if (!Array.isArray(list)) return;
            list.forEach((book) => {
                if (!book || !book.title) return;
                const key = book.title.toLowerCase().trim().replace(/\s+/g, ' ');
                if (seen.has(key)) return;
                seen.add(key);
                combined.push(book);
            });
        });

        return combined;
    };

    // --- Reusable Stack Card Slider (List Buku, Galeri, Blog, Permainan) ---
    class StackCardSlider {
        constructor(container, items, options = {}) {
            this.container = container;
            this.items = items;
            this.autoSlideMs = options.autoSlideMs !== undefined ? options.autoSlideMs : 5000;
            this.shellClass = options.shellClass || '';
            this.itemLabel = options.itemLabel || 'item';
            this.renderCard = options.renderCard;
            this.seeAllText = options.seeAllText || 'Lihat Semua';
            this.onSeeAll = options.onSeeAll || null;
            this.onActiveCardClick = options.onActiveCardClick || null;
            this.onSlideChange = options.onSlideChange || null;
            this.prevLabel = options.prevLabel || 'Sebelumnya';
            this.nextLabel = options.nextLabel || 'Berikutnya';

            this.currentIndex = 0;
            this.total = items.length;
            this.autoTimer = null;
            this.jumpBadgeTimer = null;
            this.isPaused = false;
            this.isDragging = false;
            this.horizontalLocked = false;
            this.pointerId = null;
            this.startX = 0;
            this.startY = 0;
            this.lastX = 0;
            this.lastTime = 0;
            this.velocityX = 0;
            this.currentDx = 0;
            this.wheelLock = false;

            this.render();
            this.cacheElements();
            this.applyPositions(false);
            this.bindEvents();
            this.startAutoTimer();
        }

        render() {
            const cardsHtml = this.items.map((item, index) => this.renderCard(item, index)).join('');
            const seeAllHtml = this.onSeeAll
                ? `<button type="button" class="stack-see-all-btn">${this.seeAllText}</button>`
                : '';

            const stackHtml = `
                <div class="book-stack">
                    <div class="stack-jump-badge" aria-live="polite"></div>
                    <div class="book-stack-viewport">
                        ${cardsHtml}
                    </div>
                    <div class="book-stack-controls">
                        <button type="button" class="stack-nav-btn stack-prev" aria-label="${this.prevLabel}">
                            <i data-feather="chevron-left"></i>
                        </button>
                        <div class="stack-meta">
                            <div class="stack-counter-row">
                                <span class="stack-counter">1 / ${this.total}</span>
                                ${seeAllHtml}
                            </div>
                            <div class="stack-auto-bar" aria-hidden="true">
                                <div class="stack-auto-bar-fill"></div>
                            </div>
                        </div>
                        <button type="button" class="stack-nav-btn stack-next" aria-label="${this.nextLabel}">
                            <i data-feather="chevron-right"></i>
                        </button>
                    </div>
                </div>
            `;

            this.container.innerHTML = this.shellClass
                ? `<div class="${this.shellClass}">${stackHtml}</div>`
                : stackHtml;

            if (window.feather) feather.replace();
        }

        cacheElements() {
            this.root = this.container.querySelector('.book-stack');
            this.viewport = this.container.querySelector('.book-stack-viewport');
            this.cards = Array.from(this.container.querySelectorAll('.book-stack-card'));
            this.prevBtn = this.container.querySelector('.stack-prev');
            this.nextBtn = this.container.querySelector('.stack-next');
            this.seeAllBtn = this.container.querySelector('.stack-see-all-btn');
            this.counterEl = this.container.querySelector('.stack-counter');
            this.barFill = this.container.querySelector('.stack-auto-bar-fill');
            this.jumpBadge = this.container.querySelector('.stack-jump-badge');
        }

        setSeeAllLabel(label) {
            if (this.seeAllBtn) {
                this.seeAllBtn.textContent = label;
            }
        }

        getOffset(index) {
            let diff = index - this.currentIndex;
            const half = Math.floor(this.total / 2);
            if (diff > half) diff -= this.total;
            if (diff < -half) diff += this.total;
            return diff;
        }

        applyPositions(clearInline = true) {
            this.cards.forEach((card, index) => {
                const offset = this.getOffset(index);
                if (clearInline) {
                    card.style.transform = '';
                    card.style.opacity = '';
                    card.style.filter = '';
                    card.classList.remove('exit-right');
                }

                if (offset >= -1 && offset <= 3) {
                    card.style.display = 'flex';
                    card.setAttribute('data-offset', String(offset));
                    const img = card.querySelector('img');
                    if (img && img.getAttribute('loading') === 'lazy' && offset <= 2) {
                        img.setAttribute('loading', 'eager');
                    }
                } else {
                    card.style.display = 'none';
                    card.setAttribute('data-offset', offset < 0 ? '-2' : '3');
                }
            });

            if (this.counterEl) {
                this.counterEl.textContent = `${this.currentIndex + 1} / ${this.total}`;
            }
        }

        goBy(step) {
            if (this.total <= 1 || step === 0) return;
            const prevIndex = this.currentIndex;
            this.currentIndex = (this.currentIndex + step % this.total + this.total) % this.total;
            if (this.onSlideChange) {
                this.onSlideChange(prevIndex, this.currentIndex, this.cards);
            }
            this.applyPositions(true);

            if (Math.abs(step) > 1 && this.jumpBadge) {
                this.jumpBadge.textContent = step > 0 ? `+${step} ${this.itemLabel}` : `${step} ${this.itemLabel}`;
                this.jumpBadge.classList.add('is-visible');
                clearTimeout(this.jumpBadgeTimer);
                this.jumpBadgeTimer = setTimeout(() => {
                    this.jumpBadge.classList.remove('is-visible');
                }, 900);
            }

            this.startAutoTimer();
        }

        startAutoTimer() {
            clearTimeout(this.autoTimer);
            if (this.total <= 1 || this.autoSlideMs <= 0) return;

            if (this.barFill) {
                this.barFill.style.transition = 'none';
                this.barFill.style.width = '0%';
                void this.barFill.offsetWidth;
                if (!this.isPaused && !this.isDragging && document.visibilityState !== 'hidden') {
                    this.barFill.style.transition = `width ${this.autoSlideMs}ms linear`;
                    this.barFill.style.width = '100%';
                }
            }

            if (this.isPaused || this.isDragging || document.visibilityState === 'hidden') return;

            this.autoTimer = setTimeout(() => {
                this.goBy(1);
            }, this.autoSlideMs);
        }

        pause() {
            this.isPaused = true;
            clearTimeout(this.autoTimer);
            if (this.barFill) {
                const computed = getComputedStyle(this.barFill).width;
                this.barFill.style.transition = 'none';
                this.barFill.style.width = computed;
            }
        }

        resume() {
            this.isPaused = false;
            this.startAutoTimer();
        }

        computeJumpCount(absDx, absVx) {
            if (absDx >= 280 || absVx >= 1.9) return 4;
            if (absDx >= 200 || absVx >= 1.35) return 3;
            if (absDx >= 130 || absVx >= 0.85) return 2;
            return 1;
        }

        updateDragVisuals(dx) {
            const width = this.viewport.clientWidth || 320;
            const progress = Math.min(Math.abs(dx) / Math.max(width * 0.55, 160), 1);

            const activeCard = this.cards[this.currentIndex];
            const nextCard = this.cards[(this.currentIndex + 1) % this.total];
            const prevCard = this.cards[(this.currentIndex - 1 + this.total) % this.total];

            if (activeCard) {
                const rot = (dx / width) * 10;
                const scale = 1 - progress * 0.05;
                activeCard.style.transform = `translate3d(${dx}px, 0, 0) rotate(${rot}deg) scale(${scale})`;
                activeCard.style.filter = `blur(${progress * 1.4}px)`;
                activeCard.style.opacity = String(1 - progress * 0.25);
            }

            if (dx < 0 && nextCard && nextCard !== activeCard) {
                const tx = 28 * (1 - progress);
                const ty = 6 * (1 - progress);
                const sc = 0.96 + 0.04 * progress;
                const rot = 1.4 * (1 - progress);
                const blur = 2.6 * (1 - progress);
                const op = 0.8 + 0.2 * progress;
                nextCard.style.display = 'flex';
                nextCard.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg) scale(${sc})`;
                nextCard.style.filter = `blur(${blur}px)`;
                nextCard.style.opacity = String(op);
            }

            if (dx > 0 && prevCard && prevCard !== activeCard) {
                const startTx = -width * 0.7;
                const tx = startTx * (1 - progress);
                const rot = -4 * (1 - progress);
                const sc = 0.94 + 0.06 * progress;
                const blur = 2.5 * (1 - progress);
                const op = 0.25 + 0.75 * progress;
                prevCard.style.display = 'flex';
                prevCard.style.transform = `translate3d(${tx}px, 0, 0) rotate(${rot}deg) scale(${sc})`;
                prevCard.style.filter = `blur(${blur}px)`;
                prevCard.style.opacity = String(op);
            }
        }

        bindEvents() {
            if (this.prevBtn) {
                this.prevBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.goBy(-1);
                });
            }

            if (this.nextBtn) {
                this.nextBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.goBy(1);
                });
            }

            if (this.seeAllBtn && this.onSeeAll) {
                this.seeAllBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.onSeeAll(this);
                });
            }

            // Klik card berikutnya yang ngeblur untuk langsung lanjut; klik aktif bila ada handler (cth. flip galeri)
            this.cards.forEach((card, index) => {
                card.addEventListener('click', (e) => {
                    if (this.horizontalLocked) return;
                    if (e.target.closest('a, button')) return;
                    const offset = this.getOffset(index);
                    if (offset === 1) {
                        this.goBy(1);
                    } else if (offset === 0 && this.onActiveCardClick) {
                        this.onActiveCardClick(card, index, this);
                    }
                });
            });

            // Pause on hover (desktop)
            this.root.addEventListener('mouseenter', () => {
                if (window.matchMedia('(pointer: fine)').matches) {
                    this.pause();
                }
            });
            this.root.addEventListener('mouseleave', () => {
                if (window.matchMedia('(pointer: fine)').matches) {
                    this.resume();
                }
            });

            // Pointer swipe (mendukung sentuh & drag mouse)
            this.viewport.addEventListener('pointerdown', (e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                if (e.target.closest('a, button')) return;
                this.pointerId = e.pointerId;
                this.startX = e.clientX;
                this.startY = e.clientY;
                this.lastX = e.clientX;
                this.lastTime = performance.now();
                this.velocityX = 0;
                this.currentDx = 0;
                this.horizontalLocked = false;
                this.isDragging = true;
                clearTimeout(this.autoTimer);
            });

            this.viewport.addEventListener('pointermove', (e) => {
                if (!this.isDragging || e.pointerId !== this.pointerId) return;

                const dx = e.clientX - this.startX;
                const dy = e.clientY - this.startY;

                if (!this.horizontalLocked) {
                    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
                        // Biarkan scroll vertikal sinopsis berjalan normal
                        this.isDragging = false;
                        this.startAutoTimer();
                        return;
                    }
                    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
                        this.horizontalLocked = true;
                        this.viewport.classList.add('is-dragging');
                        try {
                            this.viewport.setPointerCapture(e.pointerId);
                        } catch (_) {}
                    } else {
                        return;
                    }
                }

                const now = performance.now();
                const dt = Math.max(now - this.lastTime, 1);
                this.velocityX = (e.clientX - this.lastX) / dt;
                this.lastX = e.clientX;
                this.lastTime = now;
                this.currentDx = dx;

                this.updateDragVisuals(dx);
            });

            const endDrag = (e) => {
                if (!this.isDragging || (e.pointerId !== undefined && e.pointerId !== this.pointerId)) return;

                const wasHorizontal = this.horizontalLocked;
                const dx = this.currentDx;
                const vx = this.velocityX;

                this.isDragging = false;
                this.horizontalLocked = false;
                this.viewport.classList.remove('is-dragging');

                if (wasHorizontal) {
                    const absDx = Math.abs(dx);
                    const absVx = Math.abs(vx);
                    if (absDx > 45 || absVx > 0.35) {
                        const dir = dx < 0 || (absDx <= 45 && vx < 0) ? 1 : -1;
                        const jump = this.computeJumpCount(absDx, absVx);
                        this.goBy(dir * jump);
                    } else {
                        this.applyPositions(true);
                        this.startAutoTimer();
                    }
                } else {
                    this.startAutoTimer();
                }

                // Cegah klik tidak sengaja sesudah drag
                if (wasHorizontal) {
                    this.horizontalLocked = true;
                    setTimeout(() => { this.horizontalLocked = false; }, 50);
                }
            };

            this.viewport.addEventListener('pointerup', endDrag);
            this.viewport.addEventListener('pointercancel', endDrag);

            // Trackpad horizontal scroll support
            this.viewport.addEventListener('wheel', (e) => {
                if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 25) {
                    e.preventDefault();
                    if (this.wheelLock) return;
                    this.wheelLock = true;
                    const step = e.deltaX > 0 ? (Math.abs(e.deltaX) > 90 ? 2 : 1) : (Math.abs(e.deltaX) > 90 ? -2 : -1);
                    this.goBy(step);
                    setTimeout(() => { this.wheelLock = false; }, 320);
                }
            }, { passive: false });

            this.onVisibilityChange = () => {
                if (document.visibilityState === 'hidden') {
                    clearTimeout(this.autoTimer);
                } else if (!this.isPaused) {
                    this.startAutoTimer();
                }
            };
            document.addEventListener('visibilitychange', this.onVisibilityChange);
        }

        destroy() {
            this.isPaused = true;
            clearTimeout(this.autoTimer);
            clearTimeout(this.jumpBadgeTimer);
            if (this.onVisibilityChange) {
                document.removeEventListener('visibilitychange', this.onVisibilityChange);
            }
        }
    }

    const fetchData = async () => {
        try {
            const response = await fetch('data/data.json');
            if (!response.ok) throw new Error('Failed to fetch data');
            const data = await response.json();
            globalData = data;
            allBooks = combineAllBooks(data);

            renderBookStack(allBooks);
            if (data.gallery) {
                renderGallery(data.gallery);
            }
            if (data.blog) {
                renderBlog(data.blog);
            }
            if (data.games) {
                renderGames(data.games);
            }

            // Re-initialize for new elements
            feather.replace();
            initMagneticEffects();

        } catch (error) {
            console.error('Error loading data:', error);
        }
    };

    const renderBookCardsHtml = (books) => books.map((book) => {
        const { label, cls, progress } = getStatusMeta(book);
        return `
        <div class="book-card-wrapper reveal-stagger in-view">
            <div class="book-card">
                <div class="book-card-header">
                    <div class="img-loading-wrapper is-loading" style="border-radius: 8px;">
                        <div class="loading-icon-container">
                            <i data-feather="book-open"></i>
                        </div>
                        <img src="${book.cover}" alt="${book.title}" class="book-cover" loading="lazy" onload="this.parentElement.classList.remove('is-loading')" onerror="this.parentElement.classList.remove('is-loading'); this.src='https://via.placeholder.com/150x210?text=Cover'">
                    </div>
                    <div class="book-info">
                        <h4>${book.title}</h4>
                        <p class="book-author">${book.author || ''}</p>
                    </div>
                </div>

                <div class="progress-section" style="margin-top: 4px;">
                    <div class="stack-status-row">
                        <span class="book-status ${cls}">${label}</span>
                        <span class="cr-progress-text">${progress}% Selesai</span>
                    </div>
                    <div class="progress-container">
                        <div class="progress-fill" style="width: ${progress}%"></div>
                    </div>
                </div>

                <div class="book-sinopsis" style="margin-top: 6px; padding-top: 12px; border-top: 1px solid rgba(0, 0, 0, 0.05); flex: 1; overflow-y: auto;">
                    <h5 style="margin-bottom: 5px; font-size: 0.85rem; color: var(--text-primary);">Sinopsis</h5>
                    <p style="font-size: 0.85rem; line-height: 1.5; color: var(--text-secondary); text-align: justify;">${book.sinopsis || 'Belum ada sinopsis.'}</p>
                </div>
            </div>
        </div>
        `;
    }).join('');

    let allBooksExpanded = false;
    const setAllBooksExpanded = (expanded) => {
        const section = document.getElementById('all-books-section');
        const container = document.getElementById('all-books-container');
        if (!section || !container) return;

        allBooksExpanded = expanded;
        if (expanded) {
            container.innerHTML = renderBookCardsHtml(allBooks);
            section.style.display = '';
            if (window.feather) feather.replace();
            if (bookStackSlider) bookStackSlider.setSeeAllLabel('Tutup Semua');
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
            section.style.display = 'none';
            if (bookStackSlider) bookStackSlider.setSeeAllLabel('Lihat Semua');
        }
    };

    const closeAllBooksBtn = document.getElementById('close-all-books-btn');
    if (closeAllBooksBtn) {
        closeAllBooksBtn.addEventListener('click', () => {
            setAllBooksExpanded(false);
            const listBuku = document.getElementById('list-buku');
            if (listBuku) listBuku.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }

    const renderBookStack = (books) => {
        const container = document.getElementById('currently-reading-container');
        if (!container) return;

        if (!books || books.length === 0) {
            container.innerHTML = '<p style="text-align:center; width:100%; color:var(--text-secondary); padding: 40px 0;">Belum ada daftar buku.</p>';
            return;
        }

        bookStackSlider = new StackCardSlider(container, books, {
            autoSlideMs: 5000,
            itemLabel: 'buku',
            prevLabel: 'Buku sebelumnya',
            nextLabel: 'Buku berikutnya',
            seeAllText: 'Lihat Semua',
            onSeeAll: () => setAllBooksExpanded(!allBooksExpanded),
            renderCard: (book, index) => {
                const { label, cls, progress } = getStatusMeta(book);
                const sinopsis = book.sinopsis || 'Belum ada sinopsis.';
                const loadingAttr = index < 4 ? 'eager' : 'lazy';
                return `
                    <article class="book-stack-card" data-index="${index}" data-offset="3" style="display: none;">
                        <div class="stack-card-top">
                            <div class="img-loading-wrapper is-loading" style="border-radius: 10px; flex-shrink: 0;">
                                <div class="loading-icon-container">
                                    <i data-feather="book-open"></i>
                                    <span class="loading-text">Memuat</span>
                                </div>
                                <img src="${book.cover}" alt="${book.title}" class="cr-cover" loading="${loadingAttr}" decoding="async" draggable="false"
                                    onload="this.parentElement.classList.remove('is-loading')"
                                    onerror="this.parentElement.classList.remove('is-loading'); this.src='https://via.placeholder.com/150x210?text=Cover'">
                            </div>
                            <div class="stack-card-info">
                                <h4>${book.title}</h4>
                                <p class="stack-card-author">${book.author || ''}</p>
                                <div class="stack-status-row">
                                    <span class="book-status ${cls}">${label}</span>
                                    <span class="cr-progress-text">${progress}% Selesai</span>
                                </div>
                                <div class="cr-progress-container">
                                    <div class="cr-progress-fill" style="width: ${progress}%;"></div>
                                </div>
                            </div>
                        </div>
                        <div class="stack-card-sinopsis">
                            <h5>Sinopsis</h5>
                            <p>${sinopsis}</p>
                        </div>
                    </article>
                `;
            }
        });
    };

    const renderSearchResults = (books) => {
        const container = document.getElementById('search-results-container');
        if (!container) return;

        if (!books || books.length === 0) {
            container.innerHTML = '<p style="text-align:center; width:100%; color:var(--text-secondary); grid-column: 1 / -1; padding: 40px 0;">Yahh, buku tidak ditemukan.</p>';
            return;
        }

        container.innerHTML = renderBookCardsHtml(books);
    };

    const observeElements = (container) => {
        const elements = container.querySelectorAll('.reveal-stagger');
        elements.forEach((el, index) => {
            el.style.transitionDelay = `${index * 0.1}s`;
            revealObserver.observe(el);
        });

        const progressBars = container.querySelectorAll('.progress-fill');
        progressBars.forEach(bar => progressObserver.observe(bar));
    };

    const buildExpandedSectionHtml = (title, gridClass, cardsHtml) => `
        <div class="section-all-grid-wrap">
            <div class="stack-expanded-header">
                <span style="font-size: 0.95rem; font-weight: 700; color: var(--text-secondary);">${title}</span>
                <button type="button" class="stack-see-all-btn stack-close-btn section-collapse-btn">
                    <i data-feather="layers"></i><span>Tampilkan Stack</span>
                </button>
            </div>
            <div class="bookshelf-grid ${gridClass}">
                ${cardsHtml}
            </div>
            <div class="stack-expanded-footer">
                <button type="button" class="stack-see-all-btn stack-close-btn section-collapse-btn">
                    <i data-feather="chevron-up"></i><span>Tampilkan Sedikit</span>
                </button>
            </div>
        </div>
    `;

    const bindCollapseButtons = (container, sectionId, collapseFn) => {
        container.querySelectorAll('.section-collapse-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                collapseFn();
                const sectionEl = document.getElementById(sectionId);
                if (sectionEl) sectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
    };

    const renderBlog = (blogs, expanded = false) => {
        const container = document.getElementById('blog-container');
        const sectionEl = document.getElementById('blog');
        if (sectionEl) sectionEl.classList.toggle('pair-expanded', expanded);
        if (!container || !blogs || blogs.length === 0) {
            if (container) container.innerHTML = '<p style="text-align:center; width:100%; color:var(--text-secondary);">Belum ada tulisan blog.</p>';
            return;
        }

        if (expanded) {
            const cardsHtml = blogs.map((blog) => `
                <div class="book-card-wrapper reveal-stagger in-view" style="aspect-ratio: 3 / 5; height: auto;">
                    <div class="book-card" style="background: rgba(255, 255, 255, 0.6); backdrop-filter: blur(20px); border: 1px solid rgba(255, 255, 255, 0.8); padding: 0; overflow: hidden; display: flex; flex-direction: column;">
                        <img src="${blog.image}" alt="${blog.title}" style="width: 100%; height: 50%; object-fit: cover;" onerror="this.src='https://via.placeholder.com/600x400?text=Blog'">
                        <div style="padding: 24px; display: flex; flex-direction: column; flex-grow: 1; height: 50%;">
                            <h4 style="font-size: 1.5rem; margin-bottom: 12px; color: var(--text-primary); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${blog.title}</h4>
                            <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.6; margin-bottom: 15px; text-align: justify; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical;">${blog.excerpt}</p>
                            <a href="${blog.link}" style="margin-top: auto; color: #EC4899; font-weight: bold; text-decoration: none; font-size: 0.95rem; display: inline-flex; align-items: center; gap: 6px;">
                                Baca selengkapnya <i data-feather="arrow-right" style="width: 16px; height: 16px;"></i>
                            </a>
                        </div>
                    </div>
                </div>
            `).join('');
            container.innerHTML = buildExpandedSectionHtml(`Menampilkan semua ${blogs.length} tulisan`, '', cardsHtml);
            if (window.feather) feather.replace();
            bindCollapseButtons(container, 'blog', () => renderBlog(blogs, false));
            return;
        }

        new StackCardSlider(container, blogs, {
            autoSlideMs: 5000,
            shellClass: 'section-stack-shell media-stack',
            itemLabel: 'tulisan',
            prevLabel: 'Tulisan sebelumnya',
            nextLabel: 'Tulisan berikutnya',
            seeAllText: 'Lihat Semua',
            onSeeAll: (slider) => {
                slider.destroy();
                renderBlog(blogs, true);
            },
            renderCard: (blog, index) => {
                const loadingAttr = index < 4 ? 'eager' : 'lazy';
                return `
                    <article class="book-stack-card is-media-card" data-index="${index}" data-offset="3" style="display: none;">
                        <img src="${blog.image}" alt="${blog.title}" class="media-stack-img" loading="${loadingAttr}" decoding="async" draggable="false"
                            onerror="this.src='https://via.placeholder.com/600x400?text=Blog'">
                        <div class="media-stack-body">
                            <h4>${blog.title}</h4>
                            <p>${blog.excerpt}</p>
                            <a href="${blog.link}" style="margin-top: auto; color: #EC4899; font-weight: bold; text-decoration: none; font-size: 0.95rem; display: inline-flex; align-items: center; gap: 6px;">
                                Baca selengkapnya <i data-feather="arrow-right" style="width: 16px; height: 16px;"></i>
                            </a>
                        </div>
                    </article>
                `;
            }
        });
    };

    const renderGames = (games, expanded = false) => {
        const container = document.getElementById('game-container');
        const sectionEl = document.getElementById('games');
        if (sectionEl) sectionEl.classList.toggle('pair-expanded', expanded);
        if (!container || !games || games.length === 0) {
            if (container) container.innerHTML = '<p style="text-align:center; width:100%; color:var(--text-secondary);">Belum ada permainan.</p>';
            return;
        }

        if (expanded) {
            const cardsHtml = games.map((game) => `
                <div class="book-card-wrapper reveal-stagger in-view" style="aspect-ratio: 3 / 5; height: auto;">
                    <div class="book-card" style="background: rgba(255, 255, 255, 0.6); backdrop-filter: blur(20px); border: 1px solid rgba(255, 255, 255, 0.8); padding: 0; overflow: hidden; display: flex; flex-direction: column;">
                        <img src="${game.image}" alt="${game.title}" style="width: 100%; height: 50%; object-fit: cover;" onerror="this.src='https://via.placeholder.com/600x400?text=Game'">
                        <div style="padding: 24px; display: flex; flex-direction: column; flex-grow: 1; height: 50%;">
                            <h4 style="font-size: 1.5rem; margin-bottom: 12px; color: var(--text-primary); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${game.title}</h4>
                            <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.6; margin-bottom: 15px; text-align: justify; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical;">${game.excerpt}</p>
                            <a href="${game.link}" style="margin-top: auto; color: #10B981; font-weight: bold; text-decoration: none; font-size: 0.95rem; display: inline-flex; align-items: center; gap: 6px;">
                                Mainkan <i data-feather="play" style="width: 16px; height: 16px;"></i>
                            </a>
                        </div>
                    </div>
                </div>
            `).join('');
            container.innerHTML = buildExpandedSectionHtml(`Menampilkan semua ${games.length} permainan`, '', cardsHtml);
            if (window.feather) feather.replace();
            bindCollapseButtons(container, 'games', () => renderGames(games, false));
            return;
        }

        new StackCardSlider(container, games, {
            autoSlideMs: 5000,
            shellClass: 'section-stack-shell media-stack',
            itemLabel: 'permainan',
            prevLabel: 'Permainan sebelumnya',
            nextLabel: 'Permainan berikutnya',
            seeAllText: 'Lihat Semua',
            onSeeAll: (slider) => {
                slider.destroy();
                renderGames(games, true);
            },
            renderCard: (game, index) => {
                const loadingAttr = index < 4 ? 'eager' : 'lazy';
                return `
                    <article class="book-stack-card is-media-card" data-index="${index}" data-offset="3" style="display: none;">
                        <img src="${game.image}" alt="${game.title}" class="media-stack-img" loading="${loadingAttr}" decoding="async" draggable="false"
                            onerror="this.src='https://via.placeholder.com/600x400?text=Game'">
                        <div class="media-stack-body">
                            <h4>${game.title}</h4>
                            <p>${game.excerpt}</p>
                            <a href="${game.link}" style="margin-top: auto; color: #10B981; font-weight: bold; text-decoration: none; font-size: 0.95rem; display: inline-flex; align-items: center; gap: 6px;">
                                Mainkan <i data-feather="play" style="width: 16px; height: 16px;"></i>
                            </a>
                        </div>
                    </article>
                `;
            }
        });
    };

    const renderGallery = (galleryItems, expanded = false) => {
        const container = document.getElementById('gallery-container');
        const sectionEl = document.getElementById('gallery');
        if (sectionEl) sectionEl.classList.toggle('pair-expanded', expanded);
        if (!container || !galleryItems || galleryItems.length === 0) {
            if (container) container.innerHTML = '<p style="text-align:center; width:100%; color:var(--text-secondary);">Belum ada foto di galeri.</p>';
            return;
        }

        const itemsToRender = [...galleryItems].reverse();

        if (expanded) {
            const cardsHtml = itemsToRender.map((item) => `
                <div class="gallery-card-wrapper reveal-stagger in-view">
                    <div class="gallery-card flip-enabled" onclick="this.classList.toggle('is-flipped')">
                        <div class="gallery-card-front">
                            <div class="img-loading-wrapper is-loading" style="width: 100%; height: 100%; border-radius: inherit;">
                                <div class="loading-icon-container">
                                    <i data-feather="image"></i>
                                </div>
                                <img src="${item.image}" alt="${item.title}" class="gallery-img" loading="lazy" onload="this.parentElement.classList.remove('is-loading')" onerror="this.parentElement.classList.remove('is-loading'); this.src='https://via.placeholder.com/600x800?text=Gallery'">
                            </div>
                            <div style="position: absolute; bottom: 10px; width: 100%; text-align: center; font-size: 0.75rem; color: #fff; text-shadow: 0 1px 3px rgba(0,0,0,0.8); z-index: 10;">
                                <i data-feather="repeat" style="width: 12px; height: 12px; vertical-align: middle;"></i> Klik untuk Senandika
                            </div>
                        </div>
                        <div class="gallery-card-back">
                            <h5 style="margin-bottom: 10px; font-size: 1rem; color: var(--text-primary); border-bottom: 1px solid rgba(0,0,0,0.1); padding-bottom: 10px;">Senandika</h5>
                            <p style="font-size: 0.85rem; line-height: 1.6; color: var(--text-secondary); text-align: justify;">${item.senandika || 'Belum ada senandika untuk foto ini.'}</p>
                            <div style="margin-top: auto; padding-top: 15px; text-align: center; font-size: 0.75rem; color: var(--text-secondary); opacity: 0.6;">
                                <i data-feather="repeat" style="width: 12px; height: 12px; vertical-align: middle;"></i> Kembali
                            </div>
                        </div>
                    </div>
                </div>
            `).join('');
            container.innerHTML = buildExpandedSectionHtml(`Menampilkan semua ${itemsToRender.length} foto`, 'gallery-grid', cardsHtml);
            if (window.feather) feather.replace();
            bindCollapseButtons(container, 'gallery', () => renderGallery(galleryItems, false));
            return;
        }

        new StackCardSlider(container, itemsToRender, {
            autoSlideMs: 5000,
            shellClass: 'section-stack-shell gallery-stack',
            itemLabel: 'foto',
            prevLabel: 'Foto sebelumnya',
            nextLabel: 'Foto berikutnya',
            seeAllText: 'Lihat Semua',
            onSeeAll: (slider) => {
                slider.destroy();
                renderGallery(galleryItems, true);
            },
            onActiveCardClick: (card, _index, slider) => {
                const flipCard = card.querySelector('.gallery-card.flip-enabled');
                if (!flipCard) return;
                flipCard.classList.toggle('is-flipped');
                if (flipCard.classList.contains('is-flipped')) {
                    slider.pause();
                } else {
                    slider.resume();
                }
            },
            onSlideChange: (prevIndex, _nextIndex, cards) => {
                const prevFlip = cards[prevIndex] && cards[prevIndex].querySelector('.gallery-card.is-flipped');
                if (prevFlip) prevFlip.classList.remove('is-flipped');
            },
            renderCard: (item, index) => {
                const loadingAttr = index < 4 ? 'eager' : 'lazy';
                return `
                    <article class="book-stack-card is-gallery-card" data-index="${index}" data-offset="3" style="display: none;">
                        <div class="gallery-stack-flip">
                            <div class="gallery-card flip-enabled">
                                <div class="gallery-card-front">
                                    <div class="img-loading-wrapper is-loading" style="width: 100%; height: 100%; border-radius: inherit;">
                                        <div class="loading-icon-container">
                                            <i data-feather="image"></i>
                                        </div>
                                        <img src="${item.image}" alt="${item.title}" class="gallery-img" loading="${loadingAttr}" decoding="async" draggable="false"
                                            onload="this.parentElement.classList.remove('is-loading')"
                                            onerror="this.parentElement.classList.remove('is-loading'); this.src='https://via.placeholder.com/600x800?text=Gallery'">
                                    </div>
                                    <div style="position: absolute; bottom: 10px; width: 100%; text-align: center; font-size: 0.75rem; color: #fff; text-shadow: 0 1px 3px rgba(0,0,0,0.8); z-index: 10;">
                                        <i data-feather="repeat" style="width: 12px; height: 12px; vertical-align: middle;"></i> Klik untuk Senandika
                                    </div>
                                </div>
                                <div class="gallery-card-back">
                                    <h5 style="margin-bottom: 10px; font-size: 1rem; color: var(--text-primary); border-bottom: 1px solid rgba(0,0,0,0.1); padding-bottom: 10px;">Senandika</h5>
                                    <p style="font-size: 0.85rem; line-height: 1.6; color: var(--text-secondary); text-align: justify;">${item.senandika || 'Belum ada senandika untuk foto ini.'}</p>
                                    <div style="margin-top: auto; padding-top: 15px; text-align: center; font-size: 0.75rem; color: var(--text-secondary); opacity: 0.6;">
                                        <i data-feather="repeat" style="width: 12px; height: 12px; vertical-align: middle;"></i> Kembali
                                    </div>
                                </div>
                            </div>
                        </div>
                    </article>
                `;
            }
        });
    };

    // Start fetching
    fetchData();

    // --- Search Functionality ---
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase();
            if (!globalData) return;

            const filterBooks = (books) => {
                if (!books) return [];
                return books.filter(book =>
                    book.title.toLowerCase().includes(query) ||
                    (book.author && book.author.toLowerCase().includes(query)) ||
                    (book.sinopsis && book.sinopsis.toLowerCase().includes(query))
                );
            };

            const isSearching = query.length > 0;
            const sectionsToHide = ['home', 'about', 'games', 'gallery', 'blog', 'contact'];

            sectionsToHide.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.style.display = isSearching ? 'none' : '';
            });

            const desktopSplit = document.querySelector('.desktop-split');
            if (desktopSplit) desktopSplit.style.display = isSearching ? 'none' : '';

            document.querySelectorAll('.desktop-split-pair').forEach((pair) => {
                pair.style.display = isSearching ? 'none' : '';
            });

            const searchResultsSection = document.getElementById('search-results');
            if (searchResultsSection) {
                searchResultsSection.style.display = isSearching ? '' : 'none';
            }

            const allBooksSection = document.getElementById('all-books-section');
            if (allBooksSection) {
                allBooksSection.style.display = isSearching ? 'none' : (allBooksExpanded ? '' : 'none');
            }

            if (bookStackSlider) {
                if (isSearching) bookStackSlider.pause();
                else bookStackSlider.resume();
            }

            // Scroll to top of results if starting to search
            if (isSearching && query.length === 1) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }

            if (isSearching) {
                renderSearchResults(filterBooks(allBooks));
            }

            feather.replace();

            if (window.matchMedia("(pointer: fine)").matches) {
                // Remove existing listener if any to avoid duplicates
                const magneticElements = document.querySelectorAll('.magnetic, .magnetic-row');
                magneticElements.forEach(elem => {
                    elem.removeEventListener('mousemove', handleMagneticMove);
                    elem.removeEventListener('mouseleave', handleMagneticLeave);
                    elem.addEventListener('mousemove', handleMagneticMove);
                    elem.addEventListener('mouseleave', handleMagneticLeave);
                });
            }
        });
    }

});

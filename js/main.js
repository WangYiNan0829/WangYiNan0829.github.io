document.addEventListener('DOMContentLoaded', () => {
    
    const header = document.querySelector('.main-header');
    const nav = document.querySelector('.main-nav');
    const menuToggle = document.querySelector('.menu-toggle');
    const html = document.documentElement;
    const body = document.body;

    // --- Navigation and scrolling logic ---

    const handleScroll = () => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    };

    const navLinks = Array.from(nav.querySelectorAll('a'));

    const setMenuState = (isOpen, restoreFocus = false) => {
        nav.classList.toggle('active', isOpen);
        menuToggle.classList.toggle('active', isOpen);
        menuToggle.setAttribute('aria-expanded', String(isOpen));
        menuToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
        html.classList.toggle('no-scroll', isOpen);
        body.classList.toggle('no-scroll', isOpen);

        if (isOpen) {
            window.requestAnimationFrame(() => navLinks[0]?.focus());
        } else if (restoreFocus) {
            menuToggle.focus();
        }
    };

    menuToggle.addEventListener('click', () => {
        setMenuState(!nav.classList.contains('active'));
    });

    // Close menu when clicking on item
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            setMenuState(false);
        });
    });

    document.addEventListener('keydown', (event) => {
        if (!nav.classList.contains('active')) return;

        if (event.key === 'Escape') {
            event.preventDefault();
            setMenuState(false, true);
            return;
        }

        if (event.key === 'Tab' && navLinks.length) {
            const firstLink = navLinks[0];
            const lastLink = navLinks[navLinks.length - 1];

            if (event.shiftKey && document.activeElement === menuToggle) {
                event.preventDefault();
                lastLink.focus();
            } else if (event.shiftKey && document.activeElement === firstLink) {
                event.preventDefault();
                menuToggle.focus();
            } else if (!event.shiftKey && document.activeElement === menuToggle) {
                event.preventDefault();
                firstLink.focus();
            } else if (!event.shiftKey && document.activeElement === lastLink) {
                event.preventDefault();
                menuToggle.focus();
            }
        }
    });

    window.addEventListener('resize', () => {
        if (window.innerWidth > 768 && nav.classList.contains('active')) {
            setMenuState(false);
        }
    });

    // Listen for scroll event
    window.addEventListener('scroll', handleScroll);

    // --- Documentary reading progress ---

    const documentaryProgress = document.querySelector('.documentary-reading-progress span');
    const chapterLinks = Array.from(document.querySelectorAll('.documentary-chapter-nav a'));

    if (documentaryProgress && chapterLinks.length) {
        const chapterSections = chapterLinks.map(link => document.querySelector(link.getAttribute('href')));
        let progressTicking = false;

        const updateDocumentaryProgress = () => {
            const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
            const progress = scrollableHeight > 0 ? window.scrollY / scrollableHeight : 0;
            documentaryProgress.style.transform = `scaleX(${Math.min(Math.max(progress, 0), 1)})`;
            body.classList.toggle('documentary-story-started', window.scrollY >= window.innerHeight * 0.6);

            let activeChapter = 0;
            chapterSections.forEach((section, index) => {
                if (section && section.getBoundingClientRect().top <= window.innerHeight * 0.45) {
                    activeChapter = index;
                }
            });

            chapterLinks.forEach((link, index) => {
                const isActive = index === activeChapter;
                link.classList.toggle('active', isActive);
                if (isActive) {
                    link.setAttribute('aria-current', 'true');
                } else {
                    link.removeAttribute('aria-current');
                }
            });

            progressTicking = false;
        };

        const requestProgressUpdate = () => {
            if (!progressTicking) {
                window.requestAnimationFrame(updateDocumentaryProgress);
                progressTicking = true;
            }
        };

        window.addEventListener('scroll', requestProgressUpdate, { passive: true });
        window.addEventListener('resize', requestProgressUpdate);
        updateDocumentaryProgress();
    }

    // --- Swipeable photo frames (Community page) ---
    // The track scrolls natively (swipe / trackpad); this adds arrows,
    // position markers and arrow-key support on top.

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const arrowIcon = path => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;

    document.querySelectorAll('[data-photo-frame]').forEach(frame => {
        const track = frame.querySelector('.photo-frame-track');
        const slides = track ? Array.from(track.querySelectorAll('.photo-frame-slide')) : [];
        if (slides.length < 2) return;

        slides.forEach(slide => slide.setAttribute('draggable', 'false'));

        // Hidden slides sit outside the scroll box, so some browsers never
        // lazy-load them until swiped to. Fetch them once the first one loads.
        const loadHiddenSlides = () => slides.slice(1).forEach(slide => { slide.loading = 'eager'; });
        if (slides[0].complete) {
            loadHiddenSlides();
        } else {
            slides[0].addEventListener('load', loadHiddenSlides, { once: true });
        }

        const makeArrow = (className, label, path) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `photo-frame-btn ${className}`;
            button.setAttribute('aria-label', label);
            button.innerHTML = arrowIcon(path);
            frame.appendChild(button);
            return button;
        };

        const prevButton = makeArrow('photo-frame-prev', 'Previous photo', 'M15 5l-7 7 7 7');
        const nextButton = makeArrow('photo-frame-next', 'Next photo', 'M9 5l7 7-7 7');

        const dotsWrap = document.createElement('div');
        dotsWrap.className = 'photo-frame-dots';
        const dots = slides.map((slide, index) => {
            const dot = document.createElement('button');
            dot.type = 'button';
            dot.className = 'photo-frame-dot';
            dot.setAttribute('aria-label', `Show photo ${index + 1} of ${slides.length}`);
            dot.addEventListener('click', () => goTo(index));
            dotsWrap.appendChild(dot);
            return dot;
        });
        frame.after(dotsWrap);

        let currentIndex = -1;
        let ticking = false;

        function goTo(index, behavior) {
            const target = Math.min(Math.max(index, 0), slides.length - 1);
            track.scrollTo({
                left: target * track.clientWidth,
                behavior: behavior || (reducedMotion.matches ? 'auto' : 'smooth')
            });
        }

        function updateFrame() {
            ticking = false;
            const width = track.clientWidth || 1;
            const index = Math.min(Math.max(Math.round(track.scrollLeft / width), 0), slides.length - 1);
            if (index === currentIndex) return;
            currentIndex = index;

            dots.forEach((dot, i) => {
                dot.classList.toggle('is-active', i === index);
                if (i === index) {
                    dot.setAttribute('aria-current', 'true');
                } else {
                    dot.removeAttribute('aria-current');
                }
            });

            // Keep keyboard focus on a usable arrow when one end is reached.
            const atStart = index === 0;
            const atEnd = index === slides.length - 1;
            prevButton.disabled = false;
            nextButton.disabled = false;
            if (atStart && document.activeElement === prevButton) nextButton.focus();
            if (atEnd && document.activeElement === nextButton) prevButton.focus();
            prevButton.disabled = atStart;
            nextButton.disabled = atEnd;
        }

        prevButton.addEventListener('click', () => goTo(currentIndex - 1));
        nextButton.addEventListener('click', () => goTo(currentIndex + 1));

        track.addEventListener('keydown', event => {
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                goTo(currentIndex - 1);
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                goTo(currentIndex + 1);
            }
        });

        track.addEventListener('scroll', () => {
            if (!ticking) {
                ticking = true;
                window.requestAnimationFrame(updateFrame);
            }
        }, { passive: true });

        // A width change leaves scrollLeft at the old pixel offset; realign it.
        window.addEventListener('resize', () => goTo(currentIndex, 'auto'));

        updateFrame();
    });

    // --- Form Submission and Notification Logic ---

    const form = document.getElementById('contact-form');
    const successToast = document.getElementById('success-toast');
    const errorToast = document.getElementById('error-toast');

    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault(); 

            const submitButton = form.querySelector('.btn');
            submitButton.classList.add('loading'); 

            // Simulate a delay in sending to the server
            setTimeout(() => {
                submitButton.classList.remove('loading'); 
                
                const isSuccess = Math.random() > 0.2;

                if (isSuccess) {
                    showToast(successToast);
                    form.reset();
                } else {
                    showToast(errorToast);
                }
            }, 2000);
        });
    }

    // Function to show notification
    function showToast(toastElement) {
        toastElement.classList.remove('hidden');
        toastElement.classList.add('active');

        // Hide notification after 5 seconds
        setTimeout(() => {
            toastElement.classList.remove('active');
            // After the disappearing animation, hide the element
            setTimeout(() => {
                toastElement.classList.add('hidden');
            }, 600); // The timing should match the CSS transition.
        }, 5000);
    }
});

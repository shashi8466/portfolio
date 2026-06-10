document.addEventListener('DOMContentLoaded', () => {

    // 1. Hero Video — Autoplay with smart sound handling
    const video = document.getElementById('hero-video');
    const soundToggle = document.getElementById('sound-toggle');
    const soundIcon = document.getElementById('sound-icon');

    if (video) {
        // Start muted so autoplay is allowed by the browser
        video.muted = true;

        video.play().then(() => {
            // Autoplay started — now try to unmute
            video.muted = false;

            if (video.muted === false) {
                // Sound is on — show volume icon
                soundIcon.className = 'fas fa-volume-up';
            } else {
                // Browser blocked unmute — stay muted
                soundIcon.className = 'fas fa-volume-mute';
            }
        }).catch(() => {
            // Autoplay with sound was blocked, keep muted
            video.muted = true;
            soundIcon.className = 'fas fa-volume-mute';
        });

        // Sound toggle button
        if (soundToggle) {
            soundToggle.addEventListener('click', () => {
                video.muted = !video.muted;
                soundIcon.className = video.muted
                    ? 'fas fa-volume-mute'
                    : 'fas fa-volume-up';
            });
        }
    }

    // 2. Navbar Scroll Effect
    const navbar = document.getElementById('navbar');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });

    // 3. Scroll Reveal Animations
    const reveals = document.querySelectorAll('.reveal');

    const revealOnScroll = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.05, rootMargin: "0px 0px -20px 0px" });

    reveals.forEach(el => revealOnScroll.observe(el));

    // 4. Immediately activate hero elements already in viewport on load
    setTimeout(() => {
        reveals.forEach(el => {
            const rect = el.getBoundingClientRect();
            if (rect.top < window.innerHeight && rect.bottom >= 0) {
                el.classList.add('active');
            }
        });
    }, 50);
});

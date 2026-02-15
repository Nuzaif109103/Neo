document.addEventListener('DOMContentLoaded', () => {

    // 1. Intersection Observer for Fade-in Animations
    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.1
    };

    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target); // Only trigger once
            }
        });
    }, observerOptions);

    const fadeElements = document.querySelectorAll('.fade-in');
    fadeElements.forEach(el => observer.observe(el));


    // 2. Navbar Scroll Effect
    const navbar = document.querySelector('.navbar');

    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });


    // 3. Pricing Toggle Logic
    const pricingSwitch = document.getElementById('pricing-switch');
    const prices = document.querySelectorAll('.price');
    const periodLabels = document.querySelectorAll('.period');

    if (pricingSwitch) {
        pricingSwitch.addEventListener('change', function () {
            const isYearly = this.checked;

            prices.forEach(price => {
                // Add fade out effect
                price.style.opacity = '0';

                setTimeout(() => {
                    // Update Value
                    if (isYearly) {
                        price.textContent = '$' + price.dataset.year;
                    } else {
                        price.textContent = '$' + price.dataset.month;
                    }
                    // Fade back in
                    price.style.opacity = '1';
                }, 200);
            });

            // Update period text (optional enhancement)
            periodLabels.forEach(label => {
                label.textContent = isYearly ? '/month (billed yearly)' : '/month';
            });
        });
    }

    // 4. Smooth Scroll for Anchor Links (Enhancement upon default CSS smooth scroll)
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();

            const targetId = this.getAttribute('href');
            if (targetId === '#') return;

            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth'
                });
            }
        });
    });

});

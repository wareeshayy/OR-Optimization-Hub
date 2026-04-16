/**
 * OR Hub Dashboard - Interactive JavaScript
 */

document.addEventListener("DOMContentLoaded", () => {
  // Smooth scrolling for navigation links
  initSmoothScrolling();

  // Active nav link highlighting
  initActiveNavHighlighting();

  // Animate elements on scroll
  initScrollAnimations();

  // Add hover effects to cards
  initCardEffects();

  // Add particle effect to hero section
  initParticleEffect();
});

/**
 * Smooth scrolling for anchor links
 */
function initSmoothScrolling() {
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", function (e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute("href"));
      if (target) {
        target.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    });
  });
}

/**
 * Highlight active nav link based on scroll position
 */
function initActiveNavHighlighting() {
  const sections = document.querySelectorAll("section[id]");
  const navLinks = document.querySelectorAll(".nav-link");

  const observerOptions = {
    rootMargin: "-20% 0px -70% 0px",
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        navLinks.forEach((link) => {
          link.classList.remove("active");
          if (link.getAttribute("href") === `#${entry.target.id}`) {
            link.classList.add("active");
          }
        });
      }
    });
  }, observerOptions);

  sections.forEach((section) => observer.observe(section));
}

/**
 * Animate elements when they come into view
 */
function initScrollAnimations() {
  const animatedElements = document.querySelectorAll(
    ".feature-item, .algo-card, .doc-item"
  );

  const observerOptions = {
    threshold: 0.1,
    rootMargin: "0px 0px -50px 0px",
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = "1";
        entry.target.style.transform = "translateY(0)";
        observer.unobserve(entry.target);
      }
    });
  }, observerOptions);

  animatedElements.forEach((element) => {
    element.style.opacity = "0";
    element.style.transform = "translateY(30px)";
    element.style.transition = "opacity 0.6s ease, transform 0.6s ease";
    observer.observe(element);
  });
}

/**
 * Add interactive effects to tool cards
 */
function initCardEffects() {
  const cards = document.querySelectorAll(".tool-card");

  cards.forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Update glow position
      const glow = card.querySelector(".card-glow");
      if (glow) {
        glow.style.top = `${y - 100}px`;
        glow.style.left = `${x - 100}px`;
      }

      // Subtle tilt effect
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      const rotateX = (y - centerY) / 20;
      const rotateY = (centerX - x) / 20;

      card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
    });

    card.addEventListener("mouseleave", () => {
      card.style.transform =
        "perspective(1000px) rotateX(0) rotateY(0) translateY(0)";
    });
  });
}

/**
 * Simple particle effect for hero section
 */
function initParticleEffect() {
  const hero = document.querySelector(".hero-section");
  if (!hero) return;

  // Create occasional floating particles
  setInterval(() => {
    if (Math.random() > 0.7) {
      createParticle(hero);
    }
  }, 2000);
}

function createParticle(container) {
  const particle = document.createElement("div");
  particle.style.cssText = `
    position: absolute;
    width: 4px;
    height: 4px;
    background: rgba(59, 130, 246, 0.5);
    border-radius: 50%;
    pointer-events: none;
    left: ${Math.random() * 100}%;
    top: ${Math.random() * 100}%;
    animation: particleFloat 4s ease-out forwards;
  `;

  // Add animation keyframes if not exists
  if (!document.querySelector("#particle-styles")) {
    const style = document.createElement("style");
    style.id = "particle-styles";
    style.textContent = `
      @keyframes particleFloat {
        0% {
          opacity: 0;
          transform: scale(0) translateY(0);
        }
        20% {
          opacity: 1;
          transform: scale(1) translateY(-10px);
        }
        100% {
          opacity: 0;
          transform: scale(0.5) translateY(-100px);
        }
      }
    `;
    document.head.appendChild(style);
  }

  container.style.position = "relative";
  container.appendChild(particle);

  // Remove particle after animation
  setTimeout(() => {
    particle.remove();
  }, 4000);
}

/**
 * Add keyboard navigation support
 */
document.addEventListener("keydown", (e) => {
  // Press 1-4 to navigate to tools
  const toolCards = document.querySelectorAll(
    ".tool-card:not(.tool-card-info)"
  );
  const keyIndex = parseInt(e.key) - 1;

  if (keyIndex >= 0 && keyIndex < toolCards.length && !e.ctrlKey && !e.altKey) {
    // Don't navigate if user is typing in an input
    if (
      document.activeElement.tagName !== "INPUT" &&
      document.activeElement.tagName !== "TEXTAREA"
    ) {
      // Just focus the card for accessibility
      toolCards[keyIndex].focus();
    }
  }
});

/**
 * Add loading states for tool links
 */
document.querySelectorAll(".tool-card[href]").forEach((card) => {
  card.addEventListener("click", function (e) {
    // Add a brief loading indicator
    this.style.opacity = "0.7";
    this.style.pointerEvents = "none";

    // Visual feedback before navigation
    const arrow = this.querySelector(".tool-arrow");
    if (arrow) {
      arrow.style.transform = "translateX(10px)";
    }
  });
});

/**
 * Console welcome message
 */
console.log(
  "%c⚡ OR Hub - Operations Research Algorithm Visualizers",
  "color: #3b82f6; font-size: 16px; font-weight: bold;"
);
console.log(
  "%cBuilt for learning and solving optimization problems.",
  "color: #64748b; font-size: 12px;"
);

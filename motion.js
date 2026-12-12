/* Interaction for the portfolio: loader, live clock, horizontal gallery (wheel, drag, keys,
   touch), project index, Project Info overlay and in-view reveals. No dependencies. */
(() => {
	const root = document.documentElement;
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
	const gallery = document.querySelector(".gallery");
	const groups = [...document.querySelectorAll(".group")];
	const indexItems = [...document.querySelectorAll(".index-item")];
	const indexScroller = document.querySelector(".index-scroller");
	const infoToggle = document.querySelector(".info-toggle");
	const infoSign = document.querySelector(".info-sign");
	const info = document.querySelector(".info");
	const infoBlocks = [...document.querySelectorAll(".info-block")];
	const menuSquare = document.querySelector(".menu-square");
	const mobileContact = document.querySelector(".mobile-contact");
	const defaultTitle = document.title;

	const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
	const maxScroll = () =>
		Math.max(0, gallery.scrollWidth - gallery.clientWidth);

	/* ---------- Live London clock ---------- */
	const clockTime = document.querySelector(".clock-time");
	const clockDate = document.querySelector(".clock-date");
	const clockMobile = document.querySelector(".clock-mobile");
	const dateFormat = new Intl.DateTimeFormat("en-GB", {
		timeZone: "Europe/London",
		month: "long",
		day: "numeric",
		weekday: "long",
	});
	const timeFormat = new Intl.DateTimeFormat("en-GB", {
		timeZone: "Europe/London",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
		hour12: false,
		timeZoneName: "short",
	});

	function tickClock() {
		const now = new Date();
		const dateParts = Object.fromEntries(
			dateFormat.formatToParts(now).map((part) => [part.type, part.value]),
		);
		const timeParts = Object.fromEntries(
			timeFormat.formatToParts(now).map((part) => [part.type, part.value]),
		);
		const dateText = `${dateParts.month} ${dateParts.day}, ${dateParts.weekday},`;
		const timeText = `${timeParts.hour}:${timeParts.minute}:${timeParts.second}`;
		clockDate.textContent = dateText;
		clockTime.innerHTML = `${timeText}<span>[${timeParts.timeZoneName}]</span>`;
		clockMobile.textContent = `London · ${dateText} ${timeText} [${timeParts.timeZoneName}]`;
	}
	tickClock();
	setInterval(tickClock, 1000);

	/* ---------- Decorative grids ---------- */
	// Each grid lights a fixed number of cells: data-hot cells strongly, data-warm cells faintly.
	function seeded(seed) {
		let state = seed;
		return () => {
			state = (state * 1664525 + 1013904223) % 4294967296;
			return state / 4294967296;
		};
	}
	function buildGrid(grid, seed) {
		const panel = grid.closest(".panel");
		const columns = grid.classList.contains("art-grid--dense") ? 18 : 12;
		const cellSize = (panel.clientWidth - 24 - (columns - 1) * 2) / columns;
		const rows = Math.max(
			3,
			Math.floor((panel.clientHeight * 0.5 - 34) / (cellSize + 2)),
		);
		const total = columns * rows;
		const hot = Number(grid.dataset.hot || 0);
		const warm = Number(grid.dataset.warm || 0);
		const order = [...Array(total).keys()];
		const random = seeded(seed);
		for (let i = order.length - 1; i > 0; i -= 1) {
			const j = Math.floor(random() * (i + 1));
			[order[i], order[j]] = [order[j], order[i]];
		}
		const hotSet = new Set(order.slice(0, Math.min(hot, total)));
		const warmSet = new Set(order.slice(hot, Math.min(hot + warm, total)));
		const fragment = document.createDocumentFragment();
		for (let i = 0; i < total; i += 1) {
			const cell = document.createElement("i");
			cell.style.setProperty("--n", String(i));
			if (hotSet.has(i)) cell.className = "hot";
			else if (warmSet.has(i)) cell.className = "warm";
			fragment.appendChild(cell);
		}
		grid.replaceChildren(fragment);
	}
	const grids = [...document.querySelectorAll(".art-grid")];
	const buildGrids = () => {
		grids.forEach((grid, index) => {
			buildGrid(grid, 7 + index * 31);
		});
	};
	buildGrids();

	/* ---------- In-view reveals ---------- */
	document.querySelectorAll(".panel").forEach((panel) => {
		[...panel.children]
			.filter((child) => !child.classList.contains("art"))
			.forEach((child, index) => {
				child.style.setProperty("--i", String(index));
			});
	});
	function startRevealObserver() {
		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) {
						entry.target.classList.add("is-in");
						observer.unobserve(entry.target);
					}
				});
			},
			{ root: gallery, threshold: 0.2 },
		);
		document.querySelectorAll(".panel").forEach((panel) => {
			observer.observe(panel);
		});
	}

	/* ---------- Loader, then entrance ---------- */
	const loader = document.querySelector(".loader");
	function enterSite() {
		root.classList.add("is-ready");
		startRevealObserver();
		try {
			sessionStorage.setItem("cz-loaded", "1");
		} catch {
			/* private mode: loader simply shows again */
		}
	}
	if (root.classList.contains("returning") || reducedMotion.matches) {
		loader.classList.add("is-done");
		setTimeout(enterSite, 30);
	} else {
		const counters = [...loader.querySelectorAll(".loader-count")];
		const minimumDuration = 1150;
		const start = performance.now();
		let pageReady = false;
		Promise.all([
			document.fonts.ready,
			new Promise((resolve) =>
				document.readyState === "complete"
					? resolve()
					: addEventListener("load", resolve, { once: true }),
			),
		]).then(() => {
			pageReady = true;
		});
		const step = (now) => {
			// Count with an ease-out curve; hold at 99% until fonts and the page have loaded.
			const progress = clamp((now - start) / minimumDuration, 0, 1);
			let percent = Math.round((1 - (1 - progress) ** 3) * 100);
			if (!pageReady) percent = Math.min(percent, 99);
			counters.forEach((counter) => {
				counter.textContent = `${percent}%`;
			});
			if (percent < 100) requestAnimationFrame(step);
			else
				setTimeout(() => {
					loader.classList.add("is-done");
					setTimeout(enterSite, 220);
				}, 180);
		};
		requestAnimationFrame(step);
	}

	/* ---------- Horizontal motion ---------- */
	// One target position; every input moves the target and a single frame loop eases towards it.
	let target = 0;
	let frame = 0;
	let lastFrame = 0;
	let tween = null; // eased jump used by the project index

	function render(now) {
		const dt = lastFrame ? Math.min(now - lastFrame, 48) : 16;
		lastFrame = now;
		if (tween) {
			const t = clamp((now - tween.start) / tween.duration, 0, 1);
			const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
			gallery.scrollLeft = tween.from + (tween.to - tween.from) * eased;
			if (t >= 1) {
				target = tween.to;
				tween = null;
			}
		} else {
			target = clamp(target, 0, maxScroll());
			const current = gallery.scrollLeft;
			const distance = target - current;
			if (reducedMotion.matches || Math.abs(distance) < 0.6)
				gallery.scrollLeft = target;
			else gallery.scrollLeft = current + distance * (1 - Math.exp(-dt / 95));
		}
		updateState();
		if (tween || Math.abs(target - gallery.scrollLeft) > 0.6)
			frame = requestAnimationFrame(render);
		else {
			frame = 0;
			lastFrame = 0;
		}
	}
	function run() {
		if (!frame) frame = requestAnimationFrame(render);
	}
	function moveBy(amount) {
		if (tween) {
			target = gallery.scrollLeft;
			tween = null;
		}
		target = clamp(target + amount, 0, maxScroll());
		run();
	}
	function jumpTo(position) {
		const to = clamp(position, 0, maxScroll());
		const from = gallery.scrollLeft;
		if (reducedMotion.matches) {
			target = to;
			gallery.scrollLeft = to;
			updateState();
			return;
		}
		tween = {
			from,
			to,
			start: performance.now(),
			duration: clamp(Math.abs(to - from) * 0.22, 550, 1300),
		};
		target = to;
		run();
	}
	function stopMotion() {
		if (frame) cancelAnimationFrame(frame);
		frame = 0;
		lastFrame = 0;
		tween = null;
		target = gallery.scrollLeft;
	}
	const groupPosition = (index) =>
		groups[index].offsetLeft -
		parseFloat(getComputedStyle(gallery).paddingLeft || 0);

	/* ---------- Active project, index and title ---------- */
	let activeIndex = -1;
	function updateState() {
		const x = gallery.scrollLeft;
		root.classList.toggle("is-moved", x > 24);
		let current = 0;
		if (x >= maxScroll() - 2) current = groups.length - 1;
		else
			groups.forEach((group, index) => {
				if (group.offsetLeft <= x + gallery.clientWidth * 0.3) current = index;
			});
		if (current === activeIndex) return;
		activeIndex = current;
		indexItems.forEach((item, index) => {
			const selected = index === current;
			item.classList.toggle("is-active", selected);
			if (selected) item.setAttribute("aria-current", "true");
			else item.removeAttribute("aria-current");
		});
		infoBlocks.forEach((block) => {
			block.classList.toggle(
				"is-current",
				Number(block.dataset.for) === current,
			);
		});
		document.title =
			x > 24
				? `${groups[current].dataset.title} – Chenchen Zhang`
				: defaultTitle;
		// Keep the active index entry visible on narrow screens once its name has expanded.
		setTimeout(() => {
			const item = indexItems[current];
			const left = item.offsetLeft - indexScroller.offsetLeft;
			const visibleStart = indexScroller.scrollLeft;
			const visibleEnd = visibleStart + indexScroller.clientWidth;
			if (left < visibleStart || left + item.offsetWidth > visibleEnd) {
				indexScroller.scrollTo({
					left: Math.max(0, left - 12),
					behavior: reducedMotion.matches ? "auto" : "smooth",
				});
			}
		}, 120);
	}

	/* ---------- Wheel and trackpad ---------- */
	function canScrollInside(element, deltaY) {
		// A detail panel or the overlay keeps vertical wheel input while its own text can still move.
		const scroller = element?.closest(".detail, .info");
		if (!scroller || scroller.scrollHeight <= scroller.clientHeight + 8)
			return false;
		if (deltaY > 0)
			return (
				scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1
			);
		return scroller.scrollTop > 0;
	}
	addEventListener(
		"wheel",
		(event) => {
			if (event.ctrlKey || event.metaKey) return;
			const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
			if (info.classList.contains("is-open")) return; // the overlay scrolls natively
			if (horizontal && event.target.closest(".rail, .index-scroller")) return; // let those rows pan themselves
			if (!horizontal && canScrollInside(event.target, event.deltaY)) return;
			const delta = horizontal ? event.deltaX : event.deltaY;
			if (!delta) return;
			event.preventDefault();
			const unit =
				event.deltaMode === 1
					? 32
					: event.deltaMode === 2
						? gallery.clientWidth
						: 1;
			moveBy(delta * unit);
		},
		{ passive: false },
	);

	/* ---------- Mouse drag with momentum ---------- */
	let dragging = false;
	let dragMoved = false;
	let dragStartX = 0;
	let dragStartScroll = 0;
	let samples = [];
	gallery.addEventListener("pointerdown", (event) => {
		if (event.pointerType !== "mouse" || event.button !== 0) return;
		if (event.target.closest("a, button")) return;
		stopMotion();
		dragging = true;
		dragMoved = false;
		dragStartX = event.clientX;
		dragStartScroll = gallery.scrollLeft;
		samples = [{ x: event.clientX, t: performance.now() }];
	});
	addEventListener("pointermove", (event) => {
		if (!dragging) return;
		const distance = event.clientX - dragStartX;
		if (!dragMoved && Math.abs(distance) > 4) {
			dragMoved = true;
			gallery.classList.add("is-dragging");
			gallery.setPointerCapture?.(event.pointerId);
		}
		if (!dragMoved) return;
		gallery.scrollLeft = clamp(dragStartScroll - distance, 0, maxScroll());
		target = gallery.scrollLeft;
		samples.push({ x: event.clientX, t: performance.now() });
		if (samples.length > 6) samples.shift();
		updateState();
	});
	function endDrag() {
		if (!dragging) return;
		dragging = false;
		gallery.classList.remove("is-dragging");
		if (!dragMoved) return;
		const first = samples[0];
		const last = samples[samples.length - 1];
		const elapsed = Math.max(1, last.t - first.t);
		const velocity =
			performance.now() - last.t < 80 ? (last.x - first.x) / elapsed : 0; // px per ms
		target = gallery.scrollLeft;
		moveBy(-velocity * 320);
	}
	addEventListener("pointerup", endDrag);
	addEventListener("pointercancel", endDrag);
	addEventListener("blur", endDrag);
	gallery.addEventListener(
		"click",
		(event) => {
			if (dragMoved) {
				event.preventDefault();
				event.stopPropagation();
				dragMoved = false;
			}
		},
		true,
	);

	// Touch and trackpad scrolling are native; keep the target in step with them.
	gallery.addEventListener(
		"scroll",
		() => {
			if (!frame && !dragging) {
				target = gallery.scrollLeft;
				updateState();
			}
		},
		{ passive: true },
	);

	/* ---------- Keyboard ---------- */
	addEventListener("keydown", (event) => {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		if (event.key === "Escape") {
			setInfo(false);
			setMenu(false);
			return;
		}
		if (info.classList.contains("is-open")) return;
		const step = gallery.clientWidth * 0.85;
		const keys = {
			ArrowRight: 160,
			ArrowDown: 160,
			ArrowLeft: -160,
			ArrowUp: -160,
			PageDown: step,
			PageUp: -step,
		};
		if (event.key in keys) {
			event.preventDefault();
			moveBy(keys[event.key]);
		} else if (event.key === "Home") {
			event.preventDefault();
			jumpTo(0);
		} else if (event.key === "End") {
			event.preventDefault();
			jumpTo(maxScroll());
		} else if (event.key === " " && !event.target.closest("a, button")) {
			event.preventDefault();
			moveBy(event.shiftKey ? -step : step);
		}
	});

	/* ---------- Index, highlight cards ---------- */
	for (const item of indexItems) {
		item.addEventListener("click", () => {
			setInfo(false);
			jumpTo(groupPosition(Number(item.dataset.target)));
		});
	}
	for (const card of document.querySelectorAll("[data-jump]")) {
		card.addEventListener("click", (event) => {
			event.preventDefault();
			setInfo(false);
			jumpTo(groupPosition(Number(card.dataset.jump)));
		});
	}

	/* ---------- Project Info overlay ---------- */
	function setInfo(open) {
		infoToggle.setAttribute("aria-expanded", String(open));
		infoSign.textContent = open ? "−" : "+";
		info.classList.toggle("is-open", open);
		info.setAttribute("aria-hidden", String(!open));
		info.inert = !open;
		if (open) info.scrollTop = 0;
	}
	infoToggle.addEventListener("click", () =>
		setInfo(!info.classList.contains("is-open")),
	);

	/* ---------- Mobile contact square ---------- */
	function setMenu(open) {
		menuSquare.setAttribute("aria-expanded", String(open));
		mobileContact.hidden = !open;
	}
	menuSquare.addEventListener("click", () =>
		setMenu(menuSquare.getAttribute("aria-expanded") !== "true"),
	);

	/* ---------- Resize ---------- */
	let resizeTimer = 0;
	addEventListener(
		"resize",
		() => {
			clearTimeout(resizeTimer);
			resizeTimer = setTimeout(() => {
				stopMotion();
				buildGrids();
				activeIndex = -1;
				updateState();
			}, 150);
		},
		{ passive: true },
	);

	updateState();
})();

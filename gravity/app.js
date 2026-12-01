/*
 * Terra 3D — Cohesive Planetary Atlas (Performance-Engineered Edition)
 * Classic (non-module) script: works directly via file:// in Safari/Chrome and over http://.
 * Key performance optimizations for older GPUs:
 *  - Zero render-target FBO post-processing (single-pass additive optical bloom + instancing)
 *  - Instant Frame-1 render via fast 512x256 procedural Earth; high-res NASA textures stream
 *    asynchronously and upload one-by-one without mipmap stalls
 *  - All 40 markers batched into 5 GPU draw calls (InstancedMesh + single Points bloom cloud)
 *  - Analytical 3D ray-point picking (zero invisible hit meshes, RAF-throttled hover)
 *  - Polynomial GLSL shaders with zero pow()/exp() calls + default Smooth 1x DPR mode
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Loading screen + fail-safe diagnostics
  // ---------------------------------------------------------------------------
  var loadingScreen = document.getElementById('loading-screen');
  var loaderTitle = document.getElementById('loader-title');
  var loaderSubtitle = document.getElementById('loader-subtitle');
  var loaderRing = document.getElementById('loader-ring');
  var booted = false;

  function showFatal(title, detail) {
    if (booted) return;
    if (loaderRing) loaderRing.style.display = 'none';
    if (loaderTitle) loaderTitle.textContent = title;
    if (loaderSubtitle) loaderSubtitle.textContent = detail;
    if (loadingScreen) loadingScreen.classList.remove('is-loaded');
  }

  window.addEventListener('error', function (e) {
    var where = e && e.filename ? ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' : '';
    showFatal('The globe failed to start', ((e && e.message) || 'Unknown error') + where);
  });

  var watchdog = setTimeout(function () {
    showFatal(
      'The globe is taking too long to start',
      'WebGL did not render a frame within 12 seconds. Check that WebGL / hardware acceleration is enabled in Safari.'
    );
  }, 12000);

  if (typeof window.THREE === 'undefined') {
    showFatal('3D engine file missing', 'vendor/three.min.js could not be loaded. Keep the "vendor" folder next to index.html.');
    return;
  }
  if (typeof THREE.OrbitControls !== 'function') {
    showFatal('Controls file missing', 'vendor/OrbitControls.js could not be loaded. Keep the "vendor" folder next to index.html.');
    return;
  }

  function hasWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (err) {
      return false;
    }
  }
  if (!hasWebGL()) {
    showFatal('WebGL is not available', 'Your browser has WebGL disabled. Enable hardware acceleration or check Safari Feature Flags.');
    return;
  }

  // ---------------------------------------------------------------------------
  // 40 Curated Global Destinations (12 Cities, 10 Wonders, 10 Nature, 8 Horizons)
  // ---------------------------------------------------------------------------
  var FEATURED_LOCATIONS = [
    // --- METROPOLISES (12) ---
    { id: 'tokyo', name: 'Tokyo', country: 'Japan', category: 'Metropolis', lat: 35.6762, lng: 139.6503, utcOffset: 9, elevation: '40 m', highlight: 'Tokyo Bay & Shibuya', color: '#38bdf8',
      shortDesc: 'Luminous Pacific megacity blending serene lantern shrines with futuristic skylines.',
      description: 'Anchored along the curve of Tokyo Bay on Honshu Island, Greater Tokyo forms the largest urban illumination cluster on Earth—visible from orbit as a radiant web of rail corridors, ports, and neon districts.' },
    { id: 'new-york', name: 'New York City', country: 'United States', category: 'Metropolis', lat: 40.7128, lng: -74.006, utcOffset: -5, elevation: '10 m', highlight: 'Hudson Estuary', color: '#60a5fa',
      shortDesc: 'Towering island archipelago anchoring the bright Northeast Atlantic corridor.',
      description: 'Framed by the Hudson estuary and Long Island Sound, Manhattan’s rectilinear grid and dense skyscrapers form the glowing centerpiece of North America’s BosWash megalopolis.' },
    { id: 'paris', name: 'Paris', country: 'France', category: 'Metropolis', lat: 48.8566, lng: 2.3522, utcOffset: 1, elevation: '35 m', highlight: 'Seine Basin', color: '#38bdf8',
      shortDesc: 'The City of Light—radial Haussmann boulevards converging along the winding Seine.',
      description: 'From orbit at night, Paris reveals an iconic spiderweb of golden avenues radiating outward from the Arc de Triomphe and Île de la Cité across northern France.' },
    { id: 'london', name: 'London', country: 'United Kingdom', category: 'Metropolis', lat: 51.5072, lng: -0.1276, utcOffset: 0, elevation: '11 m', highlight: 'Prime Meridian · 0°', color: '#7dd3fc',
      shortDesc: 'Historic Thames metropolis home to Greenwich and the world’s 0° Prime Meridian.',
      description: 'Straddling the tidal River Thames in southeastern Britain, London’s Greenwich Observatory defines global longitude 0° and Coordinated Universal Time (UTC) for planetary navigation.' },
    { id: 'istanbul', name: 'Istanbul', country: 'Turkey', category: 'Metropolis', lat: 41.0082, lng: 28.9784, utcOffset: 3, elevation: '40 m', highlight: 'Bosphorus Strait', color: '#38bdf8',
      shortDesc: 'Transcontinental city of domes and bridges linking Europe and Asia across the Bosphorus.',
      description: 'Positioned on the narrow maritime gateway between the Black Sea and the Mediterranean, Istanbul’s illuminated suspension bridges visibly stitch two continents together from space.' },
    { id: 'dubai', name: 'Dubai', country: 'UAE', category: 'Metropolis', lat: 25.2048, lng: 55.2708, utcOffset: 4, elevation: '5 m', highlight: 'Palm & Burj Skyline', color: '#22d3ee',
      shortDesc: 'Futuristic Persian Gulf desert metropolis famed for geometric coastal archipelagos.',
      description: 'Rising where the Arabian Desert meets turquoise Gulf waters, Dubai’s engineered palm-shaped peninsulas and 828-meter Burj Khalifa create one of the most distinctive coastlines seen from orbit.' },
    { id: 'mumbai', name: 'Mumbai', country: 'India', category: 'Metropolis', lat: 19.076, lng: 72.8777, utcOffset: 5.5, elevation: '14 m', highlight: 'Arabian Sea Peninsula', color: '#60a5fa',
      shortDesc: 'Dynamic peninsula megacity linking the Arabian Sea to the monsoon-fed Western Ghats.',
      description: 'Built across seven historic islands fused into a sleek coastal peninsula, Mumbai shines along India’s western seaboard as South Asia’s financial, maritime, and cinema powerhouse.' },
    { id: 'shanghai', name: 'Shanghai', country: 'China', category: 'Metropolis', lat: 31.2304, lng: 121.4737, utcOffset: 8, elevation: '4 m', highlight: 'Yangtze River Delta', color: '#38bdf8',
      shortDesc: 'Hyper-dense Yangtze Delta skyline and the world’s busiest container port.',
      description: 'Sitting where the Yangtze River meets the East China Sea, Shanghai forms the radiant coastal anchor of an interconnected belt of glowing river-delta cities stretching inland.' },
    { id: 'singapore', name: 'Singapore', country: 'Singapore', category: 'Metropolis', lat: 1.3521, lng: 103.8198, utcOffset: 8, elevation: '15 m', highlight: 'Equatorial Strait · 1°N', color: '#22d3ee',
      shortDesc: 'Biophilic equatorial island city-state at the crossroads of global maritime trade.',
      description: 'Just north of the Equator at the tip of the Malay Peninsula, Singapore glows with vertical sky-gardens, solar supertrees, and hundreds of vessels anchored across the Singapore Strait.' },
    { id: 'sao-paulo', name: 'São Paulo', country: 'Brazil', category: 'Metropolis', lat: -23.5505, lng: -46.6333, utcOffset: -3, elevation: '760 m', highlight: 'Tropic of Capricorn', color: '#60a5fa',
      shortDesc: 'Southern Hemisphere’s largest metropolis perched on an Atlantic highland plateau.',
      description: 'Resting directly on the Tropic of Capricorn above Brazil’s Serra do Mar escarpment, São Paulo spans an immense constellation of urban avenues and high-rise corridors.' },
    { id: 'mexico-city', name: 'Mexico City', country: 'Mexico', category: 'Metropolis', lat: 19.4326, lng: -99.1332, utcOffset: -6, elevation: '2,240 m', highlight: 'Valley of Mexico', color: '#7dd3fc',
      shortDesc: 'High-altitude capital built over ancient Tenochtitlán inside a ring of volcanoes.',
      description: 'Cradled more than two kilometers above sea level in an endorheic highland basin ringed by snow-capped Popocatépetl and Iztaccíhuatl, Mexico City fills its ancient lakebed with light.' },
    { id: 'lagos', name: 'Lagos', country: 'Nigeria', category: 'Metropolis', lat: 6.5244, lng: 3.3792, utcOffset: 1, elevation: '12 m', highlight: 'Lagos Lagoon', color: '#38bdf8',
      shortDesc: 'Fast-growing West African coastal powerhouse spanning Atlantic barrier islands.',
      description: 'Wrapping around the calm waters of Lagos Lagoon on the Gulf of Guinea, Lagos links Victoria Island, Ikoyi, and the mainland as Africa’s most vibrant commercial and cultural hub.' },

    // --- ANCIENT & CULTURAL WONDERS (10) ---
    { id: 'giza', name: 'Giza & Cairo', country: 'Egypt', category: 'Wonder', lat: 29.9792, lng: 31.1342, utcOffset: 2, elevation: '68 m', highlight: 'Nile Delta Apex', color: '#fbbf24',
      shortDesc: 'Ancient limestone pyramids standing where the emerald Nile opens into its desert delta.',
      description: 'Few sights from space rival the Nile at night: a ribbon of gold snaking through the Sahara before blossoming into a luminous delta right beside the 4,500-year-old Pyramids of Giza.' },
    { id: 'petra', name: 'Petra', country: 'Jordan', category: 'Wonder', lat: 30.3285, lng: 35.4444, utcOffset: 3, elevation: '810 m', highlight: 'Jordan Rift Valley', color: '#f59e0b',
      shortDesc: 'Rose-red Nabataean city carved straight into towering sandstone canyons.',
      description: 'Hidden behind the narrow Siq gorge along the Dead Sea Transform fault, ancient Petra controlled incense caravan routes with ingenious flash-flood dams, cisterns, and monumental rock facades.' },
    { id: 'rome', name: 'Rome', country: 'Italy', category: 'Wonder', lat: 41.9028, lng: 12.4964, utcOffset: 1, elevation: '21 m', highlight: 'Colosseum & Tiber', color: '#fcd34d',
      shortDesc: 'The Eternal City—three millennia of amphitheaters, aqueducts, and Renaissance domes.',
      description: 'Positioned along the Tiber River in the heart of the Italian peninsula, Rome’s layered forum, Colosseum, and radial ancient consular roads remain legible in its modern street grid.' },
    { id: 'athens', name: 'Athens', country: 'Greece', category: 'Wonder', lat: 37.9838, lng: 23.7275, utcOffset: 2, elevation: '70 m', highlight: 'Acropolis & Aegean', color: '#fbbf24',
      shortDesc: 'Marble Parthenon crowning a limestone citadel overlooking the sun-bright Aegean Sea.',
      description: 'Cradled in the Attica basin between Mount Hymettus and the Saronic Gulf, Athens preserves the classical Acropolis as a luminous beacon above the Mediterranean’s island-studded cradle.' },
    { id: 'taj-mahal', name: 'Agra & Taj Mahal', country: 'India', category: 'Wonder', lat: 27.1751, lng: 78.0421, utcOffset: 5.5, elevation: '171 m', highlight: 'Yamuna Plains', color: '#fcd34d',
      shortDesc: 'Ivory-white marble mausoleum gleaming on the Indo-Gangetic plain south of the Himalayas.',
      description: 'Set on the southern bank of the Yamuna River across the brightly lit northern Indian plains, the Taj Mahal’s translucent Makrana marble shifts from rose dawn hues to silver under moonlight.' },
    { id: 'angkor-wat', name: 'Angkor Wat', country: 'Cambodia', category: 'Wonder', lat: 13.4125, lng: 103.867, utcOffset: 7, elevation: '65 m', highlight: 'Khmer Hydraulic Grid', color: '#f59e0b',
      shortDesc: 'Earth’s largest religious monument surrounded by vast ancient baray reservoirs.',
      description: 'North of Tonlé Sap lake, Angkor’s rectilinear moats, sandstone lotus towers, and kilometer-scale Khmer reservoirs stand out sharply from orbital radar and optical imagery alike.' },
    { id: 'great-wall', name: 'Great Wall', country: 'China', category: 'Wonder', lat: 40.6808, lng: 117.2329, utcOffset: 8, elevation: '760 m', highlight: 'Yan Mountain Ridges', color: '#fb923c',
      shortDesc: 'Stone Ming ramparts and beacon towers cresting the rugged ridges north of Beijing.',
      description: 'Winding across arid steppe transitions and jagged granite crests for thousands of kilometers, the Jinshanling and Mutianyu sections trace the dramatic topography of northern China.' },
    { id: 'machu-picchu', name: 'Machu Picchu', country: 'Peru', category: 'Wonder', lat: -13.1631, lng: -72.545, utcOffset: -5, elevation: '2,430 m', highlight: 'Eastern Andes', color: '#fbbf24',
      shortDesc: '15th-century Incan granite citadel perched where the Andes meet Amazon cloud forest.',
      description: 'Cradled above the hairpin bend of the Urubamba River between Andean peaks and misty tropical valleys, Machu Picchu aligns its astronomical stone temples with solstice sunrises.' },
    { id: 'chichen-itza', name: 'Chichén Itzá', country: 'Mexico', category: 'Wonder', lat: 20.6843, lng: -88.5678, utcOffset: -6, elevation: '28 m', highlight: 'Yucatán Karst & Cenotes', color: '#f59e0b',
      shortDesc: 'Stepped Mayan solar pyramid rising from dense Yucatán jungle near limestone cenotes.',
      description: 'Built upon the flat limestone platform shaped by the ancient Chicxulub crater, El Castillo encodes the 365-day solar calendar in its stairways and casts a feathered-serpent shadow each equinox.' },
    { id: 'easter-island', name: 'Easter Island', country: 'Chile', category: 'Wonder', lat: -27.1127, lng: -109.3497, utcOffset: -6, elevation: '507 m', highlight: 'Rapa Nui · South Pacific', color: '#fb923c',
      shortDesc: 'Remote volcanic triangle in the open South Pacific guarded by monumental Moai statues.',
      description: 'More than 3,500 km west of mainland South America, Rapa Nui’s three extinct volcanic cones and nearly 900 carved basalt-tuff Moai stand as one of humanity’s most isolated achievements.' },

    // --- NATURAL & GEOLOGICAL WONDERS (10) ---
    { id: 'everest', name: 'Mount Everest', country: 'Nepal / Tibet', category: 'Nature', lat: 27.9881, lng: 86.925, utcOffset: 5.75, elevation: '8,849 m', highlight: 'Himalayan Crest', color: '#34d399',
      shortDesc: 'Earth’s highest summit piercing the subtropical jet stream atop the Tibetan collision zone.',
      description: 'Forged where the Indian tectonic plate drives beneath Eurasia, Sagarmatha / Chomolungma crowns a 2,400-kilometer arc of snow-draped Himalayan peaks visible across the globe.' },
    { id: 'grand-canyon', name: 'Grand Canyon', country: 'United States', category: 'Nature', lat: 36.1069, lng: -112.1129, utcOffset: -7, elevation: '2,100 m', highlight: 'Colorado Plateau', color: '#10b981',
      shortDesc: 'Mile-deep crimson gorge carved across the Colorado Plateau over six million years.',
      description: 'Visible from orbital altitude as a dramatic dendritic scar across northern Arizona, the Grand Canyon exposes nearly two billion years of layered geological history in terracotta cliffs.' },
    { id: 'amazon', name: 'Amazon Confluence', country: 'Brazil', category: 'Nature', lat: -3.136, lng: -59.903, utcOffset: -4, elevation: '45 m', highlight: 'Meeting of Waters', color: '#34d399',
      shortDesc: 'Heart of Earth’s largest rainforest where the dark Rio Negro joins the sandy Solimões.',
      description: 'Near Manaus, two vast rivers with different temperatures, speeds, and sediment loads flow side by side for kilometers without mixing, anchoring a canopy that drives South America’s climate.' },
    { id: 'victoria-falls', name: 'Victoria Falls', country: 'Zambia / Zimbabwe', category: 'Nature', lat: -17.9243, lng: 25.8572, utcOffset: 2, elevation: '885 m', highlight: 'Zambezi Basalt Gorge', color: '#2dd4bf',
      shortDesc: 'Mosi-oa-Tunya—“The Smoke That Thunders”—plunging into a zigzag basalt chasm.',
      description: 'Spanning 1.7 kilometers across the Zambezi River plateau, Victoria Falls sends towering curtains of mist hundreds of meters skyward, nourishing a perpetual rainforest along its rim.' },
    { id: 'serengeti', name: 'Serengeti & Ngorongoro', country: 'Tanzania', category: 'Nature', lat: -3.1618, lng: 35.5877, utcOffset: 3, elevation: '1,700 m', highlight: 'East African Rift', color: '#4ade80',
      shortDesc: 'Intact volcanic caldera and golden savanna hosting Earth’s greatest wildlife migration.',
      description: 'Along the western branch of the East African Rift Valley, Ngorongoro’s 20-kilometer collapsed volcano overlooks the vast Serengeti plains shaped by millions of years of volcanic ash.' },
    { id: 'great-barrier-reef', name: 'Great Barrier Reef', country: 'Australia', category: 'Nature', lat: -18.2871, lng: 147.6992, utcOffset: 10, elevation: '0 m', highlight: 'Coral Sea · 2,300 km', color: '#2dd4bf',
      shortDesc: 'Earth’s largest living structure—nearly 3,000 turquoise coral reefs along Queensland.',
      description: 'Stretching across the warm continental shelf of the Coral Sea, this vast mosaic of lagoons, ribbon reefs, and cays glows luminous aquamarine against the deep Pacific abyss.' },
    { id: 'uluru', name: 'Uluru', country: 'Australia', category: 'Nature', lat: -25.3444, lng: 131.0369, utcOffset: 9.5, elevation: '863 m', highlight: 'Red Centre Monolith', color: '#34d399',
      shortDesc: 'Sacred 348-meter red sandstone inselberg glowing fiery crimson across Australia’s desert.',
      description: 'Rising abruptly from the arid plains of the Northern Territory, Uluru is the exposed tip of a tilted 550-million-year-old arkose rock formation rich in oxidized iron minerals.' },
    { id: 'galapagos', name: 'Galápagos Islands', country: 'Ecuador', category: 'Nature', lat: -0.6667, lng: -90.55, utcOffset: -6, elevation: '1,707 m', highlight: 'Equatorial Hotspot', color: '#10b981',
      shortDesc: 'Equatorial volcanic archipelago where three Pacific currents converge in a living lab.',
      description: 'Straddling the Equator 1,000 km off South America, these young shield-volcano islands inspired Darwin’s theory of evolution through their stark isolation and upwelling marine richness.' },
    { id: 'richat', name: 'Eye of the Sahara', country: 'Mauritania', category: 'Nature', lat: 21.124, lng: -11.402, utcOffset: 0, elevation: '430 m', highlight: 'Richat Structure · 40 km', color: '#4ade80',
      shortDesc: 'Concentric 40-kilometer geological bullseye famous as a landmark for orbital astronauts.',
      description: 'Formed by a deeply eroded symmetrical dome of Paleozoic sedimentary and igneous rock in western Mauritania, the Richat Structure stands out unmistakably across the Mauritanian Sahara.' },
    { id: 'banff', name: 'Banff & Lake Louise', country: 'Canada', category: 'Nature', lat: 51.4254, lng: -116.1773, utcOffset: -7, elevation: '1,600 m', highlight: 'Canadian Rockies', color: '#2dd4bf',
      shortDesc: 'Glacier-carved limestone peaks framing intensely turquoise alpine lakes.',
      description: 'Along the Continental Divide in Alberta, rock flour ground by ancient Columbia Icefield glaciers turns Lake Louise and Moraine Lake a vivid glacial emerald visible from high altitude.' },

    // --- EXTREME HORIZONS & SCIENCE OUTPOSTS (8) ---
    { id: 'reykjavik', name: 'Reykjavik', country: 'Iceland', category: 'Horizon', lat: 64.1466, lng: -21.9426, utcOffset: 0, elevation: '15 m', highlight: 'Mid-Atlantic Ridge', color: '#a78bfa',
      shortDesc: 'World’s northernmost sovereign capital powered by geothermal rifts beneath aurora skies.',
      description: 'Sitting on the Mid-Atlantic tectonic boundary just south of the Arctic Circle, Reykjavik pairs volcanic basalt peninsulas and steaming geothermal lagoons with views of the aurora borealis.' },
    { id: 'tromso', name: 'Tromsø', country: 'Norway', category: 'Horizon', lat: 69.6492, lng: 18.9553, utcOffset: 1, elevation: '12 m', highlight: 'Arctic Circle · 69.6°N', color: '#c084fc',
      shortDesc: 'Sub-Arctic fjord gateway bathed in midnight sun in summer and aurora curtains in winter.',
      description: 'Warmed by the Gulf Stream 350 kilometers north of the Arctic Circle, Tromsø sits directly beneath Earth’s geomagnetic aurora oval amid jagged alpine fjords.' },
    { id: 'rio', name: 'Rio de Janeiro', country: 'Brazil', category: 'Horizon', lat: -22.9068, lng: -43.1729, utcOffset: -3, elevation: '11 m', highlight: 'Guanabara Bay', color: '#f472b6',
      shortDesc: 'Granite monoliths, Atlantic surf crescents, and rainforest embracing Guanabara Bay.',
      description: 'Sculpted between Sugarloaf Mountain, Corcovado’s granite peak, and sweeping white-sand Atlantic beaches, Rio presents one of Earth’s most dramatic coastal topographies.' },
    { id: 'cape-town', name: 'Cape Town', country: 'South Africa', category: 'Horizon', lat: -33.9249, lng: 18.4241, utcOffset: 2, elevation: '25 m', highlight: 'Table Mountain', color: '#f472b6',
      shortDesc: 'Flat-topped sandstone amphitheater overlooking the meeting of two great ocean currents.',
      description: 'Guarded by the sheer cliffs of Table Mountain and the rugged Cape Peninsula, Cape Town marks Africa’s southwestern tip where cold Benguela waters mingle with warm Agulhas eddies.' },
    { id: 'sydney', name: 'Sydney', country: 'Australia', category: 'Horizon', lat: -33.8688, lng: 151.2093, utcOffset: 10, elevation: '19 m', highlight: 'Port Jackson', color: '#818cf8',
      shortDesc: 'Sun-drenched drowned-valley harbor crowned by sculptural white sails on the Tasman Sea.',
      description: 'Built around one of the world’s deepest natural harbors, Sydney stretches from golden Tasman surf beaches inland toward the eucalyptus-hazed cliffs of the Blue Mountains.' },
    { id: 'atacama', name: 'Atacama & ALMA', country: 'Chile', category: 'Horizon', lat: -23.0234, lng: -67.7538, utcOffset: -4, elevation: '5,050 m', highlight: 'Chajnantor Plateau', color: '#a78bfa',
      shortDesc: 'High-altitude hyper-arid plateau where 66 radio telescopes peer into deep cosmic origins.',
      description: 'High in the Chilean Andes above most of Earth’s atmospheric water vapor, the Atacama Desert offers the clearest astronomical skies on the planet for millimeter-wavelength observatories.' },
    { id: 'mauna-kea', name: 'Mauna Kea', country: 'United States', category: 'Horizon', lat: 19.8207, lng: -155.4681, utcOffset: -10, elevation: '4,207 m', highlight: '10.2 km From Seafloor', color: '#818cf8',
      shortDesc: 'Mid-Pacific shield volcano—tallest mountain on Earth measured from its ocean-floor base.',
      description: 'Rising more than 10 kilometers from the Pacific abyssal plain on Hawaii’s Big Island, Mauna Kea’s laminar marine air makes its summit one of humanity’s premier windows to the universe.' },
    { id: 'mcmurdo', name: 'McMurdo & Ross Ice Shelf', country: 'Antarctica', category: 'Horizon', lat: -77.8419, lng: 166.6863, utcOffset: 12, elevation: '10 m', highlight: 'Antarctic Circle · 77.8°S', color: '#c084fc',
      shortDesc: 'Humanity’s southern scientific outpost beneath active volcano Mount Erebus on Ross Island.',
      description: 'Perched at the edge of the France-sized Ross Ice Shelf, McMurdo serves as the logistics hub for South Pole astrophysics, ice-core climate science, and Antarctic glaciology.' }
  ];

  function formatCoordinates(lat, lng) {
    return Math.abs(lat).toFixed(2) + '° ' + (lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(lng).toFixed(2) + '° ' + (lng >= 0 ? 'E' : 'W');
  }

  function formatLocalTime(utcOffset) {
    var now = new Date();
    var utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    var local = new Date(utcMs + utcOffset * 3600000);
    var hh = String(local.getHours()).padStart(2, '0');
    var mm = String(local.getMinutes()).padStart(2, '0');
    var sign = utcOffset >= 0 ? '+' : '-';
    var abs = Math.abs(utcOffset);
    var h = Math.floor(abs);
    var m = Math.round((abs - h) * 60);
    return hh + ':' + mm + ' UTC' + sign + h + (m > 0 ? ':' + String(m).padStart(2, '0') : '');
  }

  var DEG2RAD = Math.PI / 180;

  /** Geographic (lat, lng) -> Cartesian aligned 1:1 with THREE.SphereGeometry UVs. */
  function latLngToVector3(lat, lng, radius) {
    var phi = (90 - lat) * DEG2RAD;
    var theta = (lng + 180) * DEG2RAD;
    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }

  function formatDistanceKm(locA, locB) {
    var a = latLngToVector3(locA.lat, locA.lng, 1);
    var b = latLngToVector3(locB.lat, locB.lng, 1);
    var km = Math.round(6371 * a.angleTo(b));
    return km.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // ---------------------------------------------------------------------------
  // Ultra-fast 512x256 procedural fallback (<5ms) + async staggered NASA textures
  // ---------------------------------------------------------------------------
  var CONTINENTS = [
    [[-168, 65], [-140, 70], [-110, 73], [-80, 70], [-62, 58], [-55, 48], [-70, 42], [-81, 25], [-97, 26], [-90, 18], [-79, 9], [-85, 11], [-105, 20], [-117, 32], [-124, 48], [-145, 60]],
    [[-52, 60], [-42, 60], [-20, 70], [-18, 81], [-55, 82], [-70, 76]],
    [[-79, 9], [-62, 10], [-50, 0], [-35, -6], [-39, -18], [-48, -28], [-65, -42], [-68, -54], [-75, -50], [-71, -30], [-70, -18], [-81, -5]],
    [[-10, 36], [-9, 43], [-4, 48], [5, 53], [10, 58], [18, 69], [32, 70], [45, 66], [55, 60], [42, 45], [28, 41], [23, 37], [15, 38], [3, 42], [-5, 36]],
    [[-6, 50], [2, 51], [-2, 58], [-7, 57]],
    [[-17, 15], [-13, 28], [-5, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -10], [35, -24], [27, -33], [18, -34], [12, -17], [9, 4], [-8, 5]],
    [[44, -25], [47, -25], [50, -13], [46, -15]],
    [[32, 31], [36, 37], [42, 42], [55, 60], [75, 72], [115, 73], [140, 70], [170, 66], [160, 55], [142, 50], [132, 42], [122, 38], [121, 23], [108, 16], [104, 1], [98, 16], [88, 22], [78, 8], [68, 23], [58, 25], [55, 22], [44, 13], [35, 28]],
    [[130, 31], [136, 34], [141, 41], [145, 44], [140, 43], [135, 36]],
    [[96, 5], [106, -6], [116, -8], [120, -2], [116, 6], [109, 2]],
    [[114, -22], [115, -34], [131, -32], [138, -35], [147, -38], [153, -28], [145, -15], [142, -11], [136, -12], [129, -14], [122, -18]],
    [[-180, -89], [-180, -72], [-120, -73], [-62, -64], [-55, -74], [0, -70], [70, -68], [140, -66], [170, -72], [180, -75], [180, -89]]
  ];

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function configureFastTexture(tex) {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  function createFallbackTextures() {
    var W = 512, H = 256;
    var toXY = function (lng, lat) { return [((lng + 180) / 360) * W, ((90 - lat) / 180) * H]; };

    var day = makeCanvas(W, H), d = day.getContext('2d');
    var water = makeCanvas(W, H), s = water.getContext('2d');

    var oceanGrad = d.createLinearGradient(0, 0, 0, H);
    oceanGrad.addColorStop(0.0, '#cfe0ee');
    oceanGrad.addColorStop(0.08, '#0c2748');
    oceanGrad.addColorStop(0.5, '#071b36');
    oceanGrad.addColorStop(0.92, '#0c2748');
    oceanGrad.addColorStop(1.0, '#dce8f2');
    d.fillStyle = oceanGrad;
    d.fillRect(0, 0, W, H);

    s.fillStyle = '#ffffff';
    s.fillRect(0, 0, W, H);

    var landGrad = d.createLinearGradient(0, 0, 0, H);
    landGrad.addColorStop(0.0, '#e5edf4');
    landGrad.addColorStop(0.15, '#486245');
    landGrad.addColorStop(0.32, '#3d683b');
    landGrad.addColorStop(0.40, '#968156');
    landGrad.addColorStop(0.52, '#2d5a30');
    landGrad.addColorStop(0.70, '#6a7446');
    landGrad.addColorStop(0.90, '#e5edf4');
    d.fillStyle = landGrad;
    s.fillStyle = '#000000';

    CONTINENTS.forEach(function (poly) {
      d.beginPath();
      s.beginPath();
      poly.forEach(function (p, i) {
        var xy = toXY(p[0], p[1]);
        if (i === 0) { d.moveTo(xy[0], xy[1]); s.moveTo(xy[0], xy[1]); }
        else { d.lineTo(xy[0], xy[1]); s.lineTo(xy[0], xy[1]); }
      });
      d.closePath(); d.fill();
      s.closePath(); s.fill();
    });

    var lights = makeCanvas(256, 128), l = lights.getContext('2d');
    l.fillStyle = '#000000';
    l.fillRect(0, 0, 256, 128);
    l.fillStyle = '#ffcf7d';
    FEATURED_LOCATIONS.forEach(function (loc) {
      if (loc.category === 'Metropolis' || loc.category === 'Wonder') {
        var lx = ((loc.lng + 180) / 360) * 256;
        var ly = ((90 - loc.lat) / 180) * 128;
        l.beginPath();
        l.arc(lx, ly, 2.2, 0, Math.PI * 2);
        l.fill();
      }
    });

    var tiny = makeCanvas(4, 2);
    var tc = tiny.getContext('2d');
    tc.fillStyle = '#000000';
    tc.fillRect(0, 0, 4, 2);

    return {
      day: configureFastTexture(new THREE.CanvasTexture(day)),
      water: configureFastTexture(new THREE.CanvasTexture(water)),
      lights: configureFastTexture(new THREE.CanvasTexture(lights)),
      topo: configureFastTexture(new THREE.CanvasTexture(tiny)),
      clouds: configureFastTexture(new THREE.CanvasTexture(tiny))
    };
  }

  function streamEmbeddedTexturesAsync(onTextureReady) {
    function beginStaggeredDecode() {
      if (!window.TERRA_TEXTURES) return;
      var order = ['day', 'water', 'lights', 'clouds', 'topo'];
      var loader = new THREE.TextureLoader();

      order.forEach(function (key, idx) {
        var src = window.TERRA_TEXTURES[key];
        if (!src) return;
        setTimeout(function () {
          loader.load(
            src,
            function (tex) {
              configureFastTexture(tex);
              onTextureReady(key, tex);
            },
            undefined,
            function () { /* keep fallback */ }
          );
        }, idx * 90);
      });
    }

    if (window.TERRA_TEXTURES) {
      beginStaggeredDecode();
      return;
    }

    var script = document.createElement('script');
    script.src = './vendor/earth-textures.js';
    script.async = true;
    script.onload = beginStaggeredDecode;
    script.onerror = function () { /* keep crisp procedural Earth */ };
    document.body.appendChild(script);
  }

  // ---------------------------------------------------------------------------
  // Optimized Algebraic GLSL Shaders (Zero pow()/exp() calls in EARTH_FRAG)
  // ---------------------------------------------------------------------------
  var EARTH_VERT = [
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vUv = uv;',
    '  vNormal = normalize(mat3(modelMatrix) * normal);',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vWorldPos = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');

  var EARTH_FRAG = [
    'uniform sampler2D uDay;',
    'uniform sampler2D uLights;',
    'uniform sampler2D uWater;',
    'uniform sampler2D uTopo;',
    'uniform vec3 uSun;',
    'uniform float uCityLights;',
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vec3 n = normalize(vNormal);',
    '  vec3 L = normalize(uSun);',
    '  vec3 V = normalize(cameraPosition - vWorldPos);',
    '  float sunDot = dot(n, L);',
    '  float dayMix = smoothstep(-0.14, 0.24, sunDot);',
    '  vec3 albedo = texture2D(uDay, vUv).rgb;',
    '  float water = texture2D(uWater, vUv).r;',
    '  float topo = texture2D(uTopo, vUv).r;',
    // Subtle single-tap relief modulation on land + soft ambient daylight
    '  float diffuse = max(sunDot, 0.0);',
    '  float relief = mix(0.92 + 0.24 * topo, 1.0, water);',
    '  vec3 dayCol = albedo * relief * (0.24 + 0.90 * (0.35 * diffuse + 0.65 * sqrt(diffuse + 0.0001)));',
    // Fast polynomial specular (s^32 via 5 multiplications, zero pow())
    '  vec3 H = normalize(L + V + vec3(0.0001));',
    '  float s = max(dot(n, H), 0.0);',
    '  float s2 = s * s;',
    '  float s4 = s2 * s2;',
    '  float s8 = s4 * s4;',
    '  float s16 = s8 * s8;',
    '  float spec = s16 * s16 * water * smoothstep(-0.02, 0.22, sunDot);',
    '  dayCol += vec3(0.54, 0.66, 0.78) * (spec * 0.54);',
    // Soft ambient night hemisphere
    '  vec3 nightCol = albedo * vec3(0.10, 0.14, 0.23) + vec3(0.005, 0.011, 0.028);',
    '  vec3 color = mix(nightCol, dayCol, dayMix);',
    // Fast twilight scattering bell curve (zero exp())
    '  float tOff = sunDot + 0.02;',
    '  float tw = max(0.0, 1.0 - tOff * tOff * 28.0);',
    '  color += vec3(0.48, 0.20, 0.07) * (tw * tw * 0.18);',
    // Conditional night-side city lights (skip texture fetch on fully sunlit pixels)
    '  if (sunDot < 0.08 && uCityLights > 0.01) {',
    '    float l = texture2D(uLights, vUv).r;',
    '    float nm = 1.0 - smoothstep(-0.18, 0.08, sunDot);',
    '    color += vec3(1.0, 0.76, 0.42) * (l * (0.78 + 0.62 * l)) * nm * uCityLights;',
    '  }',
    // Fast cubic Fresnel inner atmospheric limb haze
    '  float f = clamp(1.0 - max(dot(n, V), 0.0), 0.0, 1.0);',
    '  float fres = f * f * f;',
    '  vec3 rim = mix(vec3(0.05, 0.12, 0.28), vec3(0.30, 0.60, 1.0), smoothstep(-0.4, 0.5, sunDot));',
    '  color += rim * (fres * 0.52);',
    '  gl_FragColor = vec4(color, 1.0);',
    '}'
  ].join('\n');

  var CLOUDS_VERT = [
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'void main() {',
    '  vUv = uv;',
    '  vNormal = normalize(mat3(modelMatrix) * normal);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');

  var CLOUDS_FRAG = [
    'uniform sampler2D uClouds;',
    'uniform vec3 uSun;',
    'uniform float uOpacity;',
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'void main() {',
    '  float density = texture2D(uClouds, vUv).r;',
    '  if (density < 0.03) discard;',
    '  float sunDot = dot(normalize(vNormal), normalize(uSun));',
    '  float day = smoothstep(-0.2, 0.3, sunDot);',
    '  float tOff = sunDot + 0.03;',
    '  float sunset = max(0.0, 1.0 - tOff * tOff * 24.0);',
    '  vec3 col = mix(vec3(0.06, 0.09, 0.16), vec3(0.95, 0.98, 1.0), day) + vec3(0.85, 0.42, 0.18) * (sunset * sunset * 0.28);',
    '  gl_FragColor = vec4(col, density * uOpacity * mix(0.12, 1.0, day));',
    '}'
  ].join('\n');

  var ATMO_VERT = [
    'varying vec3 vNormal;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vNormal = normalize(mat3(modelMatrix) * normal);',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vWorldPos = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');

  var ATMO_FRAG = [
    'uniform vec3 uSun;',
    'uniform float uIntensity;',
    'varying vec3 vNormal;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vec3 n = normalize(vNormal);',
    '  vec3 v = normalize(cameraPosition - vWorldPos);',
    '  float rim = clamp(-dot(n, v) * 1.68, 0.0, 1.0);',
    '  float glow = rim * rim * sqrt(rim + 0.0001) * step(0.001, rim);',
    '  float sunF = smoothstep(-0.55, 0.65, dot(n, normalize(uSun)));',
    '  vec3 c = mix(vec3(0.05, 0.13, 0.32), vec3(0.28, 0.62, 1.0), sunF);',
    '  gl_FragColor = vec4(c * (glow * uIntensity), glow * uIntensity);',
    '}'
  ].join('\n');

  var STAR_VERT = [
    'attribute float aSize;',
    'attribute float aPhase;',
    'attribute vec3 aColor;',
    'uniform float uTime;',
    'uniform float uPixelRatio;',
    'varying vec3 vColor;',
    'varying float vTwinkle;',
    'void main() {',
    '  vColor = aColor;',
    '  vTwinkle = 0.78 + 0.22 * sin(uTime * 1.2 + aPhase);',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  gl_PointSize = aSize * uPixelRatio * (52.0 / max(-mv.z, 1.0));',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var STAR_FRAG = [
    'varying vec3 vColor;',
    'varying float vTwinkle;',
    'void main() {',
    '  float d = length(gl_PointCoord - vec2(0.5));',
    '  if (d > 0.5) discard;',
    '  gl_FragColor = vec4(vColor * vTwinkle, smoothstep(0.5, 0.06, d));',
    '}'
  ].join('\n');

  // Single-pass dual-stage optical bloom shader for all 40 markers (1 draw call!)
  var BLOOM_POINT_VERT = [
    'attribute vec3 aNormal;',
    'attribute vec3 aColor;',
    'attribute float aScale;',
    'attribute float aOpacity;',
    'uniform float uPixelRatio;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main() {',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vec3 wNorm = normalize(mat3(modelMatrix) * aNormal);',
    '  vec3 viewDir = normalize(cameraPosition - wp.xyz);',
    '  float vis = smoothstep(0.02, 0.26, dot(wNorm, viewDir));',
    '  vColor = aColor;',
    '  vAlpha = aOpacity * vis;',
    '  vec4 mv = viewMatrix * wp;',
    '  gl_PointSize = clamp(aScale * uPixelRatio * (185.0 / max(-mv.z, 0.5)), 6.0, 96.0);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var BLOOM_POINT_FRAG = [
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main() {',
    '  if (vAlpha < 0.01) discard;',
    '  float d = length(gl_PointCoord - vec2(0.5)) * 2.0;',
    '  if (d > 1.0) discard;',
    // Tight luminous core + wide smooth optical bloom halo
    '  float inv = 1.0 - d;',
    '  float core = inv * inv * inv * inv;',
    '  float halo = inv * inv * 0.42;',
    '  vec3 col = mix(vColor, vec3(1.0), core * 0.65);',
    '  float alpha = (core * 0.95 + halo) * vAlpha;',
    '  gl_FragColor = vec4(col * alpha, alpha);',
    '}'
  ].join('\n');

  // ---------------------------------------------------------------------------
  // Planetary Graticule (1 single LineSegments draw call)
  // ---------------------------------------------------------------------------
  function createPlanetaryGrid(radius) {
    var positions = [];
    var colors = [];
    var r = radius * 1.0028;

    var cSubtle = new THREE.Color('#3b5170');
    var cEquator = new THREE.Color('#38bdf8');
    var cTropic = new THREE.Color('#d97706');
    var cPolar = new THREE.Color('#10b981');

    function pushSegment(a, b, col) {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
      colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
    }

    function addParallel(lat, col, stepDeg) {
      for (var lng = -180; lng < 180; lng += stepDeg) {
        pushSegment(latLngToVector3(lat, lng, r), latLngToVector3(lat, lng + stepDeg, r), col);
      }
    }

    function addMeridian(lng, col, stepDeg) {
      for (var lat = -80; lat < 80; lat += stepDeg) {
        pushSegment(latLngToVector3(lat, lng, r), latLngToVector3(lat + stepDeg, lng, r), col);
      }
    }

    // Standard graticule parallels & meridians
    for (var lat = -60; lat <= 60; lat += 20) {
      if (lat === 0) continue;
      addParallel(lat, cSubtle, 6);
    }
    for (var lng = -180; lng < 180; lng += 30) {
      addMeridian(lng, lng === 0 ? cEquator : cSubtle, 6);
    }

    // Cohesive planetary reference circles
    addParallel(0, cEquator, 4);        // Equator
    addParallel(23.44, cTropic, 5);     // Tropic of Cancer
    addParallel(-23.44, cTropic, 5);    // Tropic of Capricorn
    addParallel(66.56, cPolar, 6);      // Arctic Circle
    addParallel(-66.56, cPolar, 6);     // Antarctic Circle

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    var mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    return new THREE.LineSegments(geo, mat);
  }

  // ---------------------------------------------------------------------------
  // Main Application
  // ---------------------------------------------------------------------------
  function start() {
    var GLOBE_RADIUS = 2.0;
    var AUTO_ROTATE_SPEED = 0.082;
    var IDLE_RESUME_MS = 2200;
    var TOUR_DWELL_MS = 5800;

    var $ = function (id) { return document.getElementById(id); };
    var canvasContainer = $('canvas-container');
    var statusDot = $('status-dot');
    var statusText = $('status-text');
    var locationsPanel = $('locations-panel');
    var locationsListEl = $('locations-list');
    var locationsCountEl = $('locations-count');
    var searchInput = $('location-search');
    var filterTabs = Array.prototype.slice.call(document.querySelectorAll('.filter-tab'));
    var mobileChipsEl = $('mobile-chips');
    var btnToggleDrawer = $('btn-toggle-drawer');

    var detailPanel = $('detail-panel');
    var detailCategory = $('detail-category');
    var detailCountry = $('detail-country');
    var detailName = $('detail-name');
    var detailShort = $('detail-short');
    var detailDescription = $('detail-description');
    var detailRoute = $('detail-route');
    var detailCoords = $('detail-coords');
    var detailTime = $('detail-time');
    var detailElevation = $('detail-elevation');
    var detailHighlight = $('detail-highlight');
    var btnCloseDetail = $('btn-close-detail');
    var btnPrevLoc = $('btn-prev-loc');
    var btnNextLoc = $('btn-next-loc');
    var btnZoomToggle = $('btn-zoom-toggle');
    var zoomToggleLabel = $('zoom-toggle-label');

    var tooltipEl = $('globe-tooltip');
    var tooltipDot = $('tooltip-dot');
    var tooltipCountry = $('tooltip-country');
    var tooltipName = $('tooltip-name');
    var tooltipDesc = $('tooltip-desc');
    var interactionHint = $('interaction-hint');

    var btnAutoRotate = $('btn-autorotate');
    var btnTour = $('btn-tour');
    var btnCityLights = $('btn-citylights');
    var btnGrid = $('btn-grid');
    var btnSunMode = $('btn-sunmode');
    var sunModeLabel = $('sunmode-label');
    var btnQuality = $('btn-quality');
    var qualityLabel = $('quality-label');
    var btnReset = $('btn-reset');

    var state = {
      autoRotateEnabled: true,
      tourActive: false,
      tourLastAdvance: 0,
      cityLightsEnabled: true,
      cityLightsValue: 1,
      gridEnabled: true,
      hdQuality: false, // Default Smooth (1x DPR) for older machines
      sunModeIndex: 0,
      activeFilter: 'all',
      searchQuery: '',
      hoveredLocation: null,
      selectedLocation: null,
      previousLocation: null,
      isCloseZoom: false,
      isPointerDown: false,
      lastInteractionTime: -Infinity,
      spinSpeed: AUTO_ROTATE_SPEED,
      mobileDrawerOpen: false
    };

    var SUN_MODES = [
      { name: 'Twilight', mode: 'twilight' },
      { name: 'Night Glow', mode: 'night' },
      { name: 'Daylight', mode: 'day' }
    ];

    var isMobile = function () { return window.innerWidth <= 768; };

    function computeTargetPixelRatio() {
      return state.hdQuality ? Math.min(window.devicePixelRatio || 1, 1.75) : 1.0;
    }

    // --- Renderer / Scene / Camera ---
    var renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    var pixelRatio = computeTargetPixelRatio();
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    canvasContainer.appendChild(renderer.domElement);

    renderer.domElement.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
    });

    var scene = new THREE.Scene();
    scene.background = new THREE.Color('#030712');

    var camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 240);

    var overviewDistance = function () { return isMobile() ? 7.15 : 6.15; };
    var focusDistance = function (closer) {
      if (closer) return isMobile() ? 3.35 : 2.98;
      return isMobile() ? 4.35 : 3.78;
    };

    camera.position.copy(latLngToVector3(22, 14, 1).normalize()).multiplyScalar(overviewDistance());

    var targetSun = latLngToVector3(20, -48, 1).normalize();
    var currentSun = targetSun.clone();

    // --- Lightweight Starfield (1,100 stars) ---
    var starCount = 1100;
    var starGeo = new THREE.BufferGeometry();
    var sPos = new Float32Array(starCount * 3);
    var sCol = new Float32Array(starCount * 3);
    var sSize = new Float32Array(starCount);
    var sPhase = new Float32Array(starCount);
    var starPalette = [
      new THREE.Color('#dbeafe'),
      new THREE.Color('#f8fafc'),
      new THREE.Color('#fef3c7'),
      new THREE.Color('#bae6fd')
    ];
    for (var i = 0; i < starCount; i++) {
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.acos(2 * Math.random() - 1);
      var rad = 52 + Math.random() * 68;
      sPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      sPos[i * 3 + 1] = rad * Math.cos(phi);
      sPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
      var pc = starPalette[Math.floor(Math.random() * starPalette.length)];
      var br = 0.35 + Math.pow(Math.random(), 2.1) * 0.6;
      sCol[i * 3] = pc.r * br;
      sCol[i * 3 + 1] = pc.g * br;
      sCol[i * 3 + 2] = pc.b * br;
      sSize[i] = 1.0 + Math.pow(Math.random(), 3) * 2.2;
      sPhase[i] = Math.random() * Math.PI * 2;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
    var starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio } }
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // --- Globe Assembly ---
    var globe = new THREE.Group();
    scene.add(globe);

    var fallback = createFallbackTextures();

    var earthMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT,
      fragmentShader: EARTH_FRAG,
      uniforms: {
        uDay: { value: fallback.day },
        uLights: { value: fallback.lights },
        uWater: { value: fallback.water },
        uTopo: { value: fallback.topo },
        uSun: { value: currentSun.clone() },
        uCityLights: { value: 1 }
      }
    });
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS, 64, 48), earthMat));

    var cloudsMat = new THREE.ShaderMaterial({
      vertexShader: CLOUDS_VERT,
      fragmentShader: CLOUDS_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uClouds: { value: fallback.clouds },
        uSun: { value: currentSun.clone() },
        uOpacity: { value: 0.72 }
      }
    });
    var clouds = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.012, 48, 36), cloudsMat);
    globe.add(clouds);

    var atmoMat = new THREE.ShaderMaterial({
      vertexShader: ATMO_VERT,
      fragmentShader: ATMO_FRAG,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uSun: { value: currentSun.clone() }, uIntensity: { value: 0.85 } }
    });
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.135, 48, 32), atmoMat));

    // Planetary lat/lng grid + Equator, Tropics & Polar Circles (1 draw call)
    var planetaryGrid = createPlanetaryGrid(GLOBE_RADIUS);
    planetaryGrid.visible = state.gridEnabled;
    globe.add(planetaryGrid);

    // --- Batched & Instanced 3D Marker System (5 draw calls for all 40 markers!) ---
    var markers = createInstancedMarkers(FEATURED_LOCATIONS, GLOBE_RADIUS);
    globe.add(markers.group);

    function createInstancedMarkers(locations, R) {
      var UP = new THREE.Vector3(0, 1, 0);
      var WHITE = new THREE.Color('#ffffff');
      var count = locations.length;
      var group = new THREE.Group();
      var entries = [];
      var byId = {};

      var stemH = R * 0.048;
      var padGeo = new THREE.CircleGeometry(R * 0.010, 16);
      padGeo.rotateX(-Math.PI / 2);

      var ringGeo = new THREE.RingGeometry(R * 0.013, R * 0.019, 24);
      ringGeo.rotateX(-Math.PI / 2);

      var stemGeo = new THREE.CylinderGeometry(R * 0.0020, R * 0.0007, stemH, 6);
      stemGeo.translate(0, stemH * 0.5, 0);

      var coreGeo = new THREE.SphereGeometry(R * 0.0115, 12, 10);

      // 1) Pads (static)
      var padsMesh = new THREE.InstancedMesh(
        padGeo,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, depthWrite: false }),
        count
      );
      // 2) Stems (instanced)
      var stemsMesh = new THREE.InstancedMesh(
        stemGeo,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false }),
        count
      );
      // 3) Beacon Orbs (instanced)
      var coresMesh = new THREE.InstancedMesh(
        coreGeo,
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
        count
      );
      // 4) Expanding Surface Pulse Rings (instanced)
      var ringsMesh = new THREE.InstancedMesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.52, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
        count
      );

      // 5) Single-Pass Optical Bloom Halos (1 Points draw call for all 40!)
      var bloomPositions = new Float32Array(count * 3);
      var bloomNormals = new Float32Array(count * 3);
      var bloomColors = new Float32Array(count * 3);
      var bloomScales = new Float32Array(count);
      var bloomOpacities = new Float32Array(count);

      var dummy = new THREE.Object3D();
      var tmpColor = new THREE.Color();

      locations.forEach(function (loc, idx) {
        var surfacePos = latLngToVector3(loc.lat, loc.lng, R * 1.003);
        var normal = surfacePos.clone().normalize();
        var quat = new THREE.Quaternion().setFromUnitVectors(UP, normal);
        var baseColor = new THREE.Color(loc.color);
        var tipPos = surfacePos.clone().addScaledVector(normal, stemH);
        var pickCenter = surfacePos.clone().addScaledVector(normal, stemH * 0.65);

        // Static pad matrix & color
        dummy.position.copy(surfacePos).addScaledVector(normal, 0.002);
        dummy.quaternion.copy(quat);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        padsMesh.setMatrixAt(idx, dummy.matrix);
        padsMesh.setColorAt(idx, baseColor);

        // Initial stem & core
        dummy.position.copy(surfacePos);
        dummy.updateMatrix();
        stemsMesh.setMatrixAt(idx, dummy.matrix);
        stemsMesh.setColorAt(idx, baseColor);

        dummy.position.copy(tipPos);
        dummy.updateMatrix();
        coresMesh.setMatrixAt(idx, dummy.matrix);
        coresMesh.setColorAt(idx, tmpColor.copy(baseColor).lerp(WHITE, 0.35));

        dummy.position.copy(surfacePos).addScaledVector(normal, 0.003);
        dummy.updateMatrix();
        ringsMesh.setMatrixAt(idx, dummy.matrix);
        ringsMesh.setColorAt(idx, baseColor);

        bloomPositions[idx * 3] = tipPos.x;
        bloomPositions[idx * 3 + 1] = tipPos.y;
        bloomPositions[idx * 3 + 2] = tipPos.z;
        bloomNormals[idx * 3] = normal.x;
        bloomNormals[idx * 3 + 1] = normal.y;
        bloomNormals[idx * 3 + 2] = normal.z;
        bloomColors[idx * 3] = baseColor.r;
        bloomColors[idx * 3 + 1] = baseColor.g;
        bloomColors[idx * 3 + 2] = baseColor.b;
        bloomScales[idx] = 1.0;
        bloomOpacities[idx] = 0.72;

        var entry = {
          idx: idx,
          location: loc,
          surfacePos: surfacePos,
          normal: normal,
          quat: quat,
          baseColor: baseColor,
          tipPos: tipPos,
          currentTipPos: tipPos.clone(),
          pickCenter: pickCenter,
          phase: idx * 0.37,
          emphasis: 0
        };
        entries.push(entry);
        byId[loc.id] = entry;
      });

      padsMesh.instanceMatrix.needsUpdate = true;
      if (padsMesh.instanceColor) padsMesh.instanceColor.needsUpdate = true;
      stemsMesh.instanceMatrix.needsUpdate = true;
      if (stemsMesh.instanceColor) stemsMesh.instanceColor.needsUpdate = true;
      coresMesh.instanceMatrix.needsUpdate = true;
      if (coresMesh.instanceColor) coresMesh.instanceColor.needsUpdate = true;
      ringsMesh.instanceMatrix.needsUpdate = true;
      if (ringsMesh.instanceColor) ringsMesh.instanceColor.needsUpdate = true;

      var bloomGeo = new THREE.BufferGeometry();
      var posAttr = new THREE.BufferAttribute(bloomPositions, 3);
      var scaleAttr = new THREE.BufferAttribute(bloomScales, 1);
      var opaAttr = new THREE.BufferAttribute(bloomOpacities, 1);
      bloomGeo.setAttribute('position', posAttr);
      bloomGeo.setAttribute('aNormal', new THREE.BufferAttribute(bloomNormals, 3));
      bloomGeo.setAttribute('aColor', new THREE.BufferAttribute(bloomColors, 3));
      bloomGeo.setAttribute('aScale', scaleAttr);
      bloomGeo.setAttribute('aOpacity', opaAttr);

      var bloomMat = new THREE.ShaderMaterial({
        vertexShader: BLOOM_POINT_VERT,
        fragmentShader: BLOOM_POINT_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uPixelRatio: { value: pixelRatio } }
      });
      var bloomPoints = new THREE.Points(bloomGeo, bloomMat);

      // Dedicated secondary selection harmonic ring (1 mesh)
      var activeRingMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      var activeRing = new THREE.Mesh(ringGeo, activeRingMat);
      activeRing.visible = false;

      group.add(padsMesh, stemsMesh, coresMesh, ringsMesh, bloomPoints, activeRing);

      // Dual-sheath geodesic flight arc (crisp core + soft additive outer glow)
      var arcGroup = null;
      var arcCore = null;
      var arcGlow = null;
      var arcProgress = 1;

      function clearArc() {
        if (!arcGroup) return;
        group.remove(arcGroup);
        arcCore.geometry.dispose();
        arcCore.material.dispose();
        arcGlow.geometry.dispose();
        arcGlow.material.dispose();
        arcGroup = null;
        arcCore = null;
        arcGlow = null;
      }

      function showArc(fromLoc, toLoc) {
        clearArc();
        if (!fromLoc || !toLoc || fromLoc.id === toLoc.id) return;
        var a = latLngToVector3(fromLoc.lat, fromLoc.lng, 1).normalize();
        var b = latLngToVector3(toLoc.lat, toLoc.lng, 1).normalize();
        var angle = a.angleTo(b);
        if (angle < 0.02) return;

        var axis = new THREE.Vector3().crossVectors(a, b);
        if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0);
        else axis.normalize();

        var lift = R * (0.06 + 0.25 * (angle / Math.PI));
        var q = new THREE.Quaternion();
        var pts = [];
        var segs = 48;
        for (var s = 0; s <= segs; s++) {
          var t = s / segs;
          q.setFromAxisAngle(axis, angle * t);
          pts.push(a.clone().applyQuaternion(q).multiplyScalar(R * 1.006 + Math.sin(Math.PI * t) * lift));
        }

        var curve = new THREE.CatmullRomCurve3(pts);
        var coreGeoArc = new THREE.TubeGeometry(curve, segs, R * 0.0024, 5, false);
        var glowGeoArc = new THREE.TubeGeometry(curve, segs, R * 0.0085, 5, false);

        var arcCol = new THREE.Color(toLoc.color);
        var coreMatArc = new THREE.MeshBasicMaterial({
          color: arcCol.clone().lerp(WHITE, 0.45),
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        var glowMatArc = new THREE.MeshBasicMaterial({
          color: arcCol,
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });

        arcCore = new THREE.Mesh(coreGeoArc, coreMatArc);
        arcGlow = new THREE.Mesh(glowGeoArc, glowMatArc);
        coreGeoArc.setDrawRange(0, 0);
        glowGeoArc.setDrawRange(0, 0);

        arcGroup = new THREE.Group();
        arcGroup.add(arcGlow, arcCore);
        arcProgress = 0;
        group.add(arcGroup);
      }

      var tmpPos = new THREE.Vector3();
      var tmpQuat = new THREE.Quaternion();
      var tmpScale = new THREE.Vector3();
      var tmpMat = new THREE.Matrix4();
      var tmpCol = new THREE.Color();

      function update(time, dt, hoveredId, selectedId) {
        var focusEntry = null;

        for (var i = 0; i < count; i++) {
          var e = entries[i];
          var isSelected = e.location.id === selectedId;
          var isHovered = e.location.id === hoveredId;
          var target = isSelected ? 1 : isHovered ? 0.65 : 0;
          e.emphasis += (target - e.emphasis) * Math.min(1, dt * 10);
          var k = e.emphasis;

          if (isSelected || (!selectedId && isHovered)) {
            focusEntry = e;
          }

          // Stem matrix
          var sy = 1.0 + k * 0.62;
          tmpPos.copy(e.surfacePos);
          tmpQuat.copy(e.quat);
          tmpScale.set(1.0 + k * 0.35, sy, 1.0 + k * 0.35);
          tmpMat.compose(tmpPos, tmpQuat, tmpScale);
          stemsMesh.setMatrixAt(i, tmpMat);

          // Core orb matrix & tip world position
          var orbY = stemH * sy;
          e.currentTipPos.copy(e.surfacePos).addScaledVector(e.normal, orbY);
          var pulse = 1.0 + 0.08 * Math.sin(time * 3.0 + e.phase);
          var coreScale = (1.0 + k * 0.48) * pulse;
          tmpScale.set(coreScale, coreScale, coreScale);
          tmpMat.compose(e.currentTipPos, tmpQuat, tmpScale);
          coresMesh.setMatrixAt(i, tmpMat);
          coresMesh.setColorAt(i, tmpCol.copy(e.baseColor).lerp(WHITE, 0.30 + k * 0.45));

          // Expanding surface sonar ring
          var waveSpeed = isSelected ? 1.45 : 0.72;
          var cyc = (((time * waveSpeed + e.phase) % 1) + 1) % 1;
          var rs = 1.0 + cyc * (1.45 + k * 1.55);
          tmpPos.copy(e.surfacePos).addScaledVector(e.normal, 0.003);
          tmpScale.set(rs, 1, rs);
          tmpMat.compose(tmpPos, tmpQuat, tmpScale);
          ringsMesh.setMatrixAt(i, tmpMat);
          // Fade ring smoothly via color brightness (additive blending)
          var ringFade = (1.0 - cyc) * (0.55 + k * 0.45);
          ringsMesh.setColorAt(i, tmpCol.copy(e.baseColor).multiplyScalar(ringFade));

          // Single-pass optical bloom halo attributes
          bloomPositions[i * 3] = e.currentTipPos.x;
          bloomPositions[i * 3 + 1] = e.currentTipPos.y;
          bloomPositions[i * 3 + 2] = e.currentTipPos.z;
          bloomScales[i] = (0.95 + k * 0.72) * pulse;
          bloomOpacities[i] = 0.62 + k * 0.38;
        }

        stemsMesh.instanceMatrix.needsUpdate = true;
        coresMesh.instanceMatrix.needsUpdate = true;
        if (coresMesh.instanceColor) coresMesh.instanceColor.needsUpdate = true;
        ringsMesh.instanceMatrix.needsUpdate = true;
        if (ringsMesh.instanceColor) ringsMesh.instanceColor.needsUpdate = true;
        posAttr.needsUpdate = true;
        scaleAttr.needsUpdate = true;
        opaAttr.needsUpdate = true;

        // Secondary selection harmonic wave on focused/hovered marker
        if (focusEntry && focusEntry.emphasis > 0.05) {
          var cyc2 = (((time * 1.45 + focusEntry.phase + 0.5) % 1) + 1) % 1;
          var rs2 = 1.0 + cyc2 * 3.1;
          activeRing.visible = true;
          activeRing.position.copy(focusEntry.surfacePos).addScaledVector(focusEntry.normal, 0.004);
          activeRing.quaternion.copy(focusEntry.quat);
          activeRing.scale.set(rs2, 1, rs2);
          activeRingMat.color.copy(focusEntry.baseColor).lerp(WHITE, 0.4);
          activeRingMat.opacity = (1.0 - cyc2) * 0.85 * focusEntry.emphasis;
        } else {
          activeRing.visible = false;
        }

        // Draw-in animation for geodesic arc
        if (arcCore && arcGlow && arcProgress < 1) {
          arcProgress = Math.min(1, arcProgress + dt * 1.4);
          var eased = 1 - Math.pow(1 - arcProgress, 3);
          var totalCore = arcCore.geometry.index ? arcCore.geometry.index.count : 0;
          var totalGlow = arcGlow.geometry.index ? arcGlow.geometry.index.count : 0;
          arcCore.geometry.setDrawRange(0, Math.floor((totalCore * eased) / 3) * 3);
          arcGlow.geometry.setDrawRange(0, Math.floor((totalGlow * eased) / 3) * 3);
        }
      }

      return {
        group: group,
        entries: entries,
        update: update,
        showArc: showArc,
        clearArc: clearArc,
        bloomMat: bloomMat,
        get: function (id) { return byId[id] || null; }
      };
    }

    // --- OrbitControls ---
    var controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.rotateSpeed = 0.62;
    controls.zoomSpeed = 0.8;
    controls.minDistance = 2.6;
    controls.maxDistance = 11.5;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI - 0.14;
    controls.target.set(0, 0, 0);
    controls.update();

    // --- Smooth Spherical Camera Flight ---
    var flight = {
      active: false, elapsed: 0, duration: 1.1,
      startDir: new THREE.Vector3(), targetDir: new THREE.Vector3(),
      startDist: 6, targetDist: 4, angle: 0, lift: 0
    };
    var fAxis = new THREE.Vector3();
    var fQuat = new THREE.Quaternion();
    var fDir = new THREE.Vector3();

    function flushInertia() {
      var d = controls.enableDamping;
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = d;
    }

    function flyTo(dir, dist, duration) {
      flushInertia();
      flight.startDir.copy(camera.position).normalize();
      flight.targetDir.copy(dir).normalize();
      flight.startDist = camera.position.length();
      flight.targetDist = dist;
      flight.angle = flight.startDir.angleTo(flight.targetDir);
      flight.lift = flight.angle > 0.75 ? Math.min(1.3, (flight.angle / Math.PI) * 1.35) : 0;
      flight.duration = THREE.MathUtils.clamp((duration || 1.1) + flight.angle * 0.16, 0.8, 1.55);
      flight.elapsed = 0;
      flight.active = true;
    }

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function updateFlight(dt) {
      flight.elapsed += dt;
      var raw = Math.min(1, flight.elapsed / flight.duration);
      var t = easeInOutCubic(raw);
      if (flight.angle < 1e-4) {
        fDir.copy(flight.targetDir);
      } else {
        fAxis.crossVectors(flight.startDir, flight.targetDir);
        if (fAxis.lengthSq() < 1e-6) {
          fAxis.set(0, 1, 0);
          if (Math.abs(flight.startDir.y) > 0.9) fAxis.set(1, 0, 0);
          fAxis.crossVectors(flight.startDir, fAxis).normalize();
        } else {
          fAxis.normalize();
        }
        fQuat.setFromAxisAngle(fAxis, flight.angle * t);
        fDir.copy(flight.startDir).applyQuaternion(fQuat).normalize();
      }
      var dist = THREE.MathUtils.lerp(flight.startDist, flight.targetDist, t) + Math.sin(Math.PI * t) * flight.lift;
      camera.position.copy(fDir).multiplyScalar(dist);
      controls.update();
      if (raw >= 1) flight.active = false;
    }

    function framedDirection(loc) {
      var lat = THREE.MathUtils.clamp(loc.lat + (isMobile() ? -9 : 0), -82, 82);
      return latLngToVector3(lat, loc.lng, 1).normalize();
    }

    // --- Analytical 3D Ray-Point Marker Picking (Zero Hit Meshes!) ---
    var raycaster = new THREE.Raycaster();
    var ndc = new THREE.Vector2();
    var down = { x: 0, y: 0, time: 0, moved: false };
    var hoverCursor = { x: 0, y: 0, dirty: false, overCanvas: false };
    var camToMarker = new THREE.Vector3();
    var projVec = new THREE.Vector3();

    function dismissHint() {
      if (interactionHint) interactionHint.classList.add('is-faded');
    }

    function isFrontFacing(entry, threshold) {
      camToMarker.copy(camera.position).sub(entry.surfacePos).normalize();
      return entry.normal.dot(camToMarker) > threshold;
    }

    function pickMarker(clientX, clientY, isTouch) {
      var rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      // Scale pick tolerance gently with camera zoom distance
      var distScale = THREE.MathUtils.clamp(camera.position.length() / 6.0, 0.55, 1.25);
      var hitRadius = GLOBE_RADIUS * (isTouch ? 0.088 : 0.066) * distScale;
      var hitRadiusSq = hitRadius * hitRadius;

      var bestLoc = null;
      var bestDistSq = hitRadiusSq;
      var list = markers.entries;

      for (var i = 0; i < list.length; i++) {
        var entry = list[i];
        if (!isFrontFacing(entry, 0.1)) continue;
        var dSq = raycaster.ray.distanceSqToPoint(entry.pickCenter);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestLoc = entry.location;
        }
      }
      return bestLoc;
    }

    function stopTour() {
      if (!state.tourActive) return;
      state.tourActive = false;
      btnTour.classList.remove('is-active');
      btnTour.setAttribute('aria-pressed', 'false');
    }

    renderer.domElement.addEventListener('pointerdown', function (e) {
      state.isPointerDown = true;
      state.lastInteractionTime = performance.now();
      flight.active = false;
      stopTour();
      down.x = e.clientX;
      down.y = e.clientY;
      down.time = performance.now();
      down.moved = false;
      canvasContainer.classList.add('is-dragging');
      dismissHint();
      if (state.mobileDrawerOpen) setDrawer(false);
    });

    window.addEventListener('pointermove', function (e) {
      if (state.isPointerDown) {
        var dx = e.clientX - down.x;
        var dy = e.clientY - down.y;
        if (dx * dx + dy * dy > 36) down.moved = true;
        state.lastInteractionTime = performance.now();
        return;
      }
      if (e.pointerType === 'touch') return;
      if (e.target === renderer.domElement) {
        hoverCursor.x = e.clientX;
        hoverCursor.y = e.clientY;
        hoverCursor.overCanvas = true;
        hoverCursor.dirty = true;
      } else {
        hoverCursor.overCanvas = false;
        hoverCursor.dirty = false;
        if (!e.target.closest || !e.target.closest('.location-item')) {
          state.hoveredLocation = null;
          canvasContainer.classList.remove('is-pointer');
        }
      }
    });

    window.addEventListener('pointerup', function (e) {
      if (!state.isPointerDown) return;
      state.isPointerDown = false;
      state.lastInteractionTime = performance.now();
      canvasContainer.classList.remove('is-dragging');
      var quick = performance.now() - down.time < 450;
      if (!down.moved && quick && e.target === renderer.domElement) {
        var loc = pickMarker(e.clientX, e.clientY, e.pointerType === 'touch');
        if (loc) {
          if (state.selectedLocation && state.selectedLocation.id === loc.id) toggleCloser();
          else selectLocation(loc);
        }
      }
    });

    window.addEventListener('pointercancel', function () {
      state.isPointerDown = false;
      canvasContainer.classList.remove('is-dragging');
    });

    renderer.domElement.addEventListener('wheel', function () {
      flight.active = false;
      stopTour();
      state.lastInteractionTime = performance.now();
      dismissHint();
    }, { passive: true });

    // --- UI: Filter, Search, List, Mobile Chips, Details ---
    function getFilteredLocations() {
      var q = state.searchQuery.trim().toLowerCase();
      return FEATURED_LOCATIONS.filter(function (loc) {
        if (state.activeFilter !== 'all' && loc.category !== state.activeFilter) return false;
        if (!q) return true;
        return (
          loc.name.toLowerCase().indexOf(q) !== -1 ||
          loc.country.toLowerCase().indexOf(q) !== -1 ||
          loc.category.toLowerCase().indexOf(q) !== -1 ||
          loc.highlight.toLowerCase().indexOf(q) !== -1 ||
          loc.shortDesc.toLowerCase().indexOf(q) !== -1
        );
      });
    }

    function el(tag, className, text) {
      var n = document.createElement(tag);
      if (className) n.className = className;
      if (text !== undefined) n.textContent = text;
      return n;
    }

    function renderList() {
      var list = getFilteredLocations();
      locationsCountEl.textContent = String(list.length);
      locationsListEl.innerHTML = '';

      if (list.length === 0) {
        locationsListEl.appendChild(el('div', 'empty-results', 'No destinations match "' + state.searchQuery + '"'));
      } else {
        var frag = document.createDocumentFragment();
        list.forEach(function (loc) {
          var btn = el('button', 'location-item');
          btn.type = 'button';
          btn.dataset.id = loc.id;
          btn.setAttribute('role', 'option');
          btn.style.setProperty('--item-color', loc.color);
          var sel = !!(state.selectedLocation && state.selectedLocation.id === loc.id);
          btn.classList.toggle('is-selected', sel);
          btn.setAttribute('aria-selected', String(sel));

          var content = el('span', 'loc-content');
          var top = el('span', 'loc-top');
          top.appendChild(el('span', 'loc-name', loc.name));
          top.appendChild(el('span', 'loc-country', loc.country));
          content.appendChild(top);
          content.appendChild(el('span', 'loc-summary', loc.shortDesc));
          btn.appendChild(el('span', 'loc-beacon'));
          btn.appendChild(content);

          btn.addEventListener('mouseenter', function () { state.hoveredLocation = loc; });
          btn.addEventListener('mouseleave', function () {
            if (state.hoveredLocation && state.hoveredLocation.id === loc.id) state.hoveredLocation = null;
          });
          btn.addEventListener('click', function () {
            stopTour();
            selectLocation(loc);
            if (state.mobileDrawerOpen) setDrawer(false);
          });
          frag.appendChild(btn);
        });
        locationsListEl.appendChild(frag);
      }

      renderChips(list);
    }

    function renderChips(list) {
      var source = list && list.length ? list : FEATURED_LOCATIONS;
      mobileChipsEl.innerHTML = '';
      var frag = document.createDocumentFragment();
      source.forEach(function (loc) {
        var chip = el('button', 'mobile-chip');
        chip.type = 'button';
        chip.dataset.id = loc.id;
        chip.style.setProperty('--chip-color', loc.color);
        var sel = !!(state.selectedLocation && state.selectedLocation.id === loc.id);
        chip.classList.toggle('is-selected', sel);
        chip.appendChild(el('span', 'mobile-chip-dot'));
        chip.appendChild(el('span', '', loc.name));
        chip.addEventListener('click', function () {
          stopTour();
          selectLocation(loc);
        });
        frag.appendChild(chip);
      });
      mobileChipsEl.appendChild(frag);
    }

    function syncSelection() {
      var id = state.selectedLocation ? state.selectedLocation.id : null;
      Array.prototype.forEach.call(locationsListEl.querySelectorAll('.location-item'), function (n) {
        var on = n.dataset.id === id;
        n.classList.toggle('is-selected', on);
        n.setAttribute('aria-selected', String(on));
        if (on && n.scrollIntoView) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
      Array.prototype.forEach.call(mobileChipsEl.querySelectorAll('.mobile-chip'), function (n) {
        var on = n.dataset.id === id;
        n.classList.toggle('is-selected', on);
        if (on && isMobile() && n.scrollIntoView) n.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      });
    }

    function fillDetails(loc, prevLoc) {
      detailCategory.textContent = loc.category;
      detailCategory.style.color = loc.color;
      detailCategory.style.borderColor = loc.color + '66';
      detailCategory.style.backgroundColor = loc.color + '22';
      detailCountry.textContent = loc.country;
      detailName.textContent = loc.name;
      detailShort.textContent = loc.shortDesc;
      detailDescription.textContent = loc.description;
      detailCoords.textContent = formatCoordinates(loc.lat, loc.lng);
      detailTime.textContent = formatLocalTime(loc.utcOffset);
      detailElevation.textContent = loc.elevation;
      detailHighlight.textContent = loc.highlight;
      zoomToggleLabel.textContent = state.isCloseZoom ? 'Standard Orbit' : 'Closer Look';

      if (prevLoc && prevLoc.id !== loc.id) {
        detailRoute.textContent = 'Great-Circle Flight from ' + prevLoc.name + ' · ' + formatDistanceKm(prevLoc, loc) + ' km';
        detailRoute.classList.remove('is-hidden');
      } else {
        detailRoute.classList.add('is-hidden');
      }

      detailPanel.classList.remove('is-hidden');
    }

    function selectLocation(loc) {
      var prev = state.selectedLocation;
      state.previousLocation = prev;
      state.selectedLocation = loc;
      state.isCloseZoom = false;
      dismissHint();
      if (prev && prev.id !== loc.id) markers.showArc(prev, loc);
      else if (!prev) markers.clearArc();
      fillDetails(loc, prev);
      syncSelection();
      flyTo(framedDirection(loc), focusDistance(false), 1.1);
    }

    function toggleCloser() {
      if (!state.selectedLocation) return;
      state.isCloseZoom = !state.isCloseZoom;
      zoomToggleLabel.textContent = state.isCloseZoom ? 'Standard Orbit' : 'Closer Look';
      flyTo(framedDirection(state.selectedLocation), focusDistance(state.isCloseZoom), 0.8);
    }

    function clearSelection(flyOut) {
      stopTour();
      var dir = camera.position.clone().normalize();
      state.selectedLocation = null;
      state.previousLocation = null;
      state.isCloseZoom = false;
      markers.clearArc();
      detailPanel.classList.add('is-hidden');
      detailRoute.classList.add('is-hidden');
      syncSelection();
      if (flyOut) {
        var lat = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) / DEG2RAD, -25, 28);
        var lng = Math.atan2(dir.z, -dir.x) / DEG2RAD - 180;
        flyTo(latLngToVector3(lat, lng, 1).normalize(), overviewDistance(), 1.0);
      }
    }

    function step(delta) {
      var list = getFilteredLocations();
      if (list.length === 0) list = FEATURED_LOCATIONS;
      if (!state.selectedLocation) { selectLocation(list[0]); return; }
      var idx = list.findIndex(function (l) { return l.id === state.selectedLocation.id; });
      if (idx === -1) { selectLocation(list[0]); return; }
      selectLocation(list[(idx + delta + list.length) % list.length]);
    }

    function setDrawer(open) {
      state.mobileDrawerOpen = open;
      locationsPanel.classList.toggle('is-mobile-open', open);
      btnToggleDrawer.setAttribute('aria-expanded', String(open));
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.searchQuery = searchInput.value || '';
        renderList();
      });
    }

    filterTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        filterTabs.forEach(function (t) {
          t.classList.remove('is-active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('is-active');
        tab.setAttribute('aria-selected', 'true');
        state.activeFilter = tab.dataset.filter;
        renderList();
      });
    });

    btnToggleDrawer.addEventListener('click', function () { setDrawer(!state.mobileDrawerOpen); });
    btnCloseDetail.addEventListener('click', function () { clearSelection(true); });
    btnPrevLoc.addEventListener('click', function () { stopTour(); step(-1); });
    btnNextLoc.addEventListener('click', function () { stopTour(); step(1); });
    btnZoomToggle.addEventListener('click', toggleCloser);

    btnAutoRotate.addEventListener('click', function () {
      stopTour();
      state.autoRotateEnabled = !state.autoRotateEnabled;
      if (state.autoRotateEnabled && state.selectedLocation) clearSelection(false);
      btnAutoRotate.classList.toggle('is-active', state.autoRotateEnabled);
      btnAutoRotate.setAttribute('aria-pressed', String(state.autoRotateEnabled));
    });

    btnTour.addEventListener('click', function () {
      state.tourActive = !state.tourActive;
      btnTour.classList.toggle('is-active', state.tourActive);
      btnTour.setAttribute('aria-pressed', String(state.tourActive));
      if (state.tourActive) {
        state.tourLastAdvance = performance.now();
        step(1);
      }
    });

    btnCityLights.addEventListener('click', function () {
      state.cityLightsEnabled = !state.cityLightsEnabled;
      btnCityLights.classList.toggle('is-active', state.cityLightsEnabled);
      btnCityLights.setAttribute('aria-pressed', String(state.cityLightsEnabled));
    });

    btnGrid.addEventListener('click', function () {
      state.gridEnabled = !state.gridEnabled;
      planetaryGrid.visible = state.gridEnabled;
      btnGrid.classList.toggle('is-active', state.gridEnabled);
      btnGrid.setAttribute('aria-pressed', String(state.gridEnabled));
    });

    btnSunMode.addEventListener('click', function () {
      state.sunModeIndex = (state.sunModeIndex + 1) % SUN_MODES.length;
      sunModeLabel.textContent = 'Sun: ' + SUN_MODES[state.sunModeIndex].name;
      btnSunMode.classList.toggle('is-active', state.sunModeIndex !== 0);
    });

    function applyQuality(hd) {
      state.hdQuality = !!hd;
      pixelRatio = computeTargetPixelRatio();
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight);
      starMat.uniforms.uPixelRatio.value = pixelRatio;
      markers.bloomMat.uniforms.uPixelRatio.value = pixelRatio;
      qualityLabel.textContent = state.hdQuality ? 'Perf: HD' : 'Perf: Smooth';
      btnQuality.classList.toggle('is-active', state.hdQuality);
      btnQuality.setAttribute('aria-pressed', String(state.hdQuality));
    }

    btnQuality.addEventListener('click', function () {
      applyQuality(!state.hdQuality);
    });

    btnReset.addEventListener('click', function () {
      state.autoRotateEnabled = true;
      btnAutoRotate.classList.add('is-active');
      btnAutoRotate.setAttribute('aria-pressed', 'true');
      clearSelection(true);
    });

    window.addEventListener('keydown', function (e) {
      if (document.activeElement === searchInput) {
        if (e.key === 'Escape') {
          searchInput.value = '';
          state.searchQuery = '';
          renderList();
          searchInput.blur();
        }
        return;
      }
      if (e.key === 'Escape' && state.selectedLocation) clearSelection(true);
      else if (e.key === 'ArrowRight' && state.selectedLocation) { stopTour(); step(1); }
      else if (e.key === 'ArrowLeft' && state.selectedLocation) { stopTour(); step(-1); }
      else if (e.key === ' ' && document.activeElement === document.body) {
        e.preventDefault();
        btnAutoRotate.click();
      }
    });

    // --- HUD Status & Projected Tooltip ---
    function interacting(now) {
      return state.isPointerDown || now - state.lastInteractionTime < IDLE_RESUME_MS;
    }

    var lastStatus = '';
    function updateStatus(now) {
      var cls = '';
      var text;
      if (state.tourActive && state.selectedLocation) {
        cls = 'is-focused';
        text = 'World Tour · ' + state.selectedLocation.name;
      } else if (state.selectedLocation) {
        cls = 'is-focused';
        text = 'Focused · ' + state.selectedLocation.name;
      } else if (!state.autoRotateEnabled) {
        text = 'Auto-Spin Off';
      } else if (interacting(now) || state.hoveredLocation) {
        text = 'Paused · Interacting';
      } else {
        cls = 'is-active';
        text = 'Auto-Rotate';
      }
      var key = cls + '|' + text;
      if (key === lastStatus) return;
      lastStatus = key;
      statusDot.classList.remove('is-active', 'is-focused');
      if (cls) statusDot.classList.add(cls);
      statusText.textContent = text;
    }

    var tooltipLocId = null;
    function hideTooltip() {
      tooltipEl.classList.remove('is-visible');
      tooltipEl.setAttribute('aria-hidden', 'true');
    }

    function updateTooltip() {
      var loc = state.hoveredLocation || state.selectedLocation;
      if (!loc) { hideTooltip(); tooltipLocId = null; return; }
      var entry = markers.get(loc.id);
      if (!entry || !isFrontFacing(entry, 0.14)) { hideTooltip(); return; }

      projVec.copy(entry.currentTipPos).project(camera);
      var W = window.innerWidth, H = window.innerHeight;
      var x = (projVec.x * 0.5 + 0.5) * W;
      var y = (-projVec.y * 0.5 + 0.5) * H;
      var mob = isMobile();
      var minX = mob ? 115 : 135;
      var minY = mob ? 182 : 96;
      var maxY = mob ? H * 0.52 : H - 90;
      x = THREE.MathUtils.clamp(x, minX, Math.max(minX, W - minX));
      y = THREE.MathUtils.clamp(y, minY, Math.max(minY, maxY));

      if (tooltipLocId !== loc.id) {
        tooltipDot.style.backgroundColor = loc.color;
        tooltipDot.style.boxShadow = '0 0 8px ' + loc.color;
        tooltipCountry.textContent = loc.country;
        tooltipName.textContent = loc.name;
        tooltipDesc.textContent = loc.shortDesc;
        tooltipLocId = loc.id;
      }
      tooltipEl.classList.toggle('is-locked', !!(state.selectedLocation && state.selectedLocation.id === loc.id));
      tooltipEl.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%, calc(-100% - 16px))';
      tooltipEl.classList.add('is-visible');
      tooltipEl.setAttribute('aria-hidden', 'false');
    }

    // --- Sun Modes ---
    var WORLD_UP = new THREE.Vector3(0, 1, 0);
    var vRight = new THREE.Vector3();
    var vUp = new THREE.Vector3();
    var vCam = new THREE.Vector3();

    function updateSun(time, dt) {
      var mode = SUN_MODES[state.sunModeIndex].mode;
      vCam.copy(camera.position).normalize();
      vRight.crossVectors(WORLD_UP, vCam);
      if (vRight.lengthSq() < 1e-6) vRight.set(1, 0, 0);
      else vRight.normalize();

      if (mode === 'twilight') {
        targetSun.copy(latLngToVector3(19, -42 + Math.sin(time * 0.04) * 18, 1)).normalize();
      } else if (mode === 'night') {
        targetSun.copy(vCam).multiplyScalar(-0.78).addScaledVector(vRight, 0.58).addScaledVector(WORLD_UP, 0.22).normalize();
      } else {
        vUp.crossVectors(vCam, vRight).normalize();
        targetSun.copy(vCam).multiplyScalar(0.76).addScaledVector(vRight, -0.48).addScaledVector(vUp, 0.36).normalize();
      }
      currentSun.lerp(targetSun, Math.min(1, dt * 3.5)).normalize();
      earthMat.uniforms.uSun.value.copy(currentSun);
      cloudsMat.uniforms.uSun.value.copy(currentSun);
      atmoMat.uniforms.uSun.value.copy(currentSun);
    }

    // --- Resize ---
    window.addEventListener('resize', function () {
      var w = window.innerWidth, h = window.innerHeight;
      pixelRatio = computeTargetPixelRatio();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(w, h);
      starMat.uniforms.uPixelRatio.value = pixelRatio;
      markers.bloomMat.uniforms.uPixelRatio.value = pixelRatio;
    });

    renderList();

    // --- Main Single-Pass Render Loop + Auto-FPS Guard ---
    var clock = new THREE.Clock();
    var slowFrameAccumulator = 0;
    var slowFrameCount = 0;

    function frame() {
      requestAnimationFrame(frame);
      var dt = Math.min(clock.getDelta(), 0.05);
      var time = clock.elapsedTime;
      var now = performance.now();

      // Auto-step down from HD to Smooth if sustained FPS < 36fps on older hardware
      if (state.hdQuality) {
        slowFrameAccumulator += dt;
        slowFrameCount++;
        if (slowFrameCount >= 50) {
          if (slowFrameAccumulator / slowFrameCount > 0.028) {
            applyQuality(false);
          }
          slowFrameAccumulator = 0;
          slowFrameCount = 0;
        }
      }

      // Guided World Tour progression
      if (state.tourActive && !flight.active && now - state.tourLastAdvance >= TOUR_DWELL_MS) {
        state.tourLastAdvance = now;
        step(1);
      }

      // RAF-throttled hover picking
      if (hoverCursor.dirty && hoverCursor.overCanvas && !state.isPointerDown && !flight.active) {
        hoverCursor.dirty = false;
        var hovered = pickMarker(hoverCursor.x, hoverCursor.y, false);
        state.hoveredLocation = hovered;
        canvasContainer.classList.toggle('is-pointer', !!hovered);
      }

      // Smooth Auto-Rotate
      var shouldSpin =
        state.autoRotateEnabled &&
        !state.tourActive &&
        !flight.active &&
        !state.selectedLocation &&
        !state.hoveredLocation &&
        !interacting(now);

      state.spinSpeed += ((shouldSpin ? AUTO_ROTATE_SPEED : 0) - state.spinSpeed) * Math.min(1, dt * 4.5);
      if (!flight.active && Math.abs(state.spinSpeed) > 0.0002) {
        var ang = -state.spinSpeed * dt;
        var c = Math.cos(ang), s = Math.sin(ang);
        var px = camera.position.x, pz = camera.position.z;
        camera.position.x = px * c - pz * s;
        camera.position.z = px * s + pz * c;
      }

      if (flight.active) {
        updateFlight(dt);
      } else {
        controls.rotateSpeed = 0.64 * THREE.MathUtils.clamp((camera.position.length() - 2.4) / 4.5, 0.28, 1);
        controls.update();
      }

      clouds.rotation.y = time * 0.009;
      starMat.uniforms.uTime.value = time;
      state.cityLightsValue += ((state.cityLightsEnabled ? 1 : 0) - state.cityLightsValue) * Math.min(1, dt * 6);
      earthMat.uniforms.uCityLights.value = state.cityLightsValue;

      updateSun(time, dt);
      markers.update(
        time,
        dt,
        state.hoveredLocation ? state.hoveredLocation.id : null,
        state.selectedLocation ? state.selectedLocation.id : null
      );
      updateStatus(now);
      updateTooltip();

      renderer.render(scene, camera);

      if (!booted) {
        booted = true;
        clearTimeout(watchdog);
        loadingScreen.classList.add('is-loaded');
        // Stream optimized NASA textures asynchronously after Frame 1 is already live
        setTimeout(function () {
          streamEmbeddedTexturesAsync(function (key, tex) {
            if (key === 'day') earthMat.uniforms.uDay.value = tex;
            else if (key === 'water') earthMat.uniforms.uWater.value = tex;
            else if (key === 'lights') earthMat.uniforms.uLights.value = tex;
            else if (key === 'topo') earthMat.uniforms.uTopo.value = tex;
            else if (key === 'clouds') cloudsMat.uniforms.uClouds.value = tex;
          });
        }, 70);
      }
    }

    frame();
  }

  function boot() {
    try {
      start();
    } catch (err) {
      console.error(err);
      showFatal('The globe failed to start', (err && err.message) || String(err));
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

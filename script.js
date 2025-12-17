document.addEventListener('DOMContentLoaded', () => {
    // Set current date
    const dateElement = document.getElementById('currentDate');
    const today = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    dateElement.textContent = today.toLocaleDateString('bn-BD', options);
    document.getElementById('year').textContent = new Date().getFullYear();

    // Initialize
    fetchNews();
    setupEventListeners();

    // Auto-refresh every 20 minutes (1000 * 60 * 20)
    setInterval(fetchNews, 1200000);
});

// Multi-source Feeds for broader coverage
const FEED_URLS = [
    'https://www.prothomalo.com/feed', // Main
    'https://www.prothomalo.com/bangladesh/feed',
    'https://www.prothomalo.com/international/feed',
    'https://www.prothomalo.com/sports/feed',
    'https://www.prothomalo.com/entertainment/feed',
    'https://www.prothomalo.com/business/feed',
    'https://www.prothomalo.com/lifestyle/feed',
    'https://www.prothomalo.com/technology/feed',
    // New Feeds for more volume (+30 approx)
    'https://www.prothomalo.com/opinion/feed',
    'https://www.prothomalo.com/chakri/feed',
    'https://www.prothomalo.com/durporobash/feed'
];

// State
let allNews = [];
let currentCategory = 'all';

async function fetchNews() {
    const loader = document.getElementById('loader');
    const container = document.getElementById('news-container');

    try {
        if (allNews.length === 0) loader.style.display = 'block';

        const cacheBuster = `&t=${new Date().getTime()}`;

        // Fetch all feeds in parallel
        const promises = FEED_URLS.map(url => {
            const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(url)}${cacheBuster}`;
            return fetch(apiUrl).then(res => res.json()).catch(err => null);
        });

        const results = await Promise.all(promises);

        // Aggregate items
        let combinedNews = [];
        const seenTitles = new Set();

        results.forEach(data => {
            if (data && data.status === 'ok' && data.items) {
                data.items.forEach(item => {
                    // Deduplicate based on title
                    if (!seenTitles.has(item.title)) {
                        seenTitles.add(item.title);
                        combinedNews.push(item);
                    }
                });
            }
        });

        // Sort by Date (Newest First)
        combinedNews.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

        if (combinedNews.length > 0) {
            allNews = combinedNews;
            renderNews();
        } else {
            console.error('No news fetched from any source');
        }

    } catch (error) {
        console.error('Error fetching news:', error);
    } finally {
        loader.style.display = 'none';
    }
}

function setupEventListeners() {
    // Category Filtering
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();

            // UI Update
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            e.target.classList.add('active');

            // Logic Update
            currentCategory = e.target.getAttribute('data-category');
            renderNews();
        });
    });

    // Search
    const searchInput = document.getElementById('searchInput');
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        renderNews(query);
    });

    // Modal Close
    const modal = document.getElementById('newsModal');
    const span = document.getElementsByClassName('close-modal')[0];
    span.onclick = function () {
        modal.style.display = "none";
        document.body.style.overflow = 'auto'; // Re-enable scrolling
    }
    window.onclick = function (event) {
        if (event.target == modal) {
            modal.style.display = "none";
            document.body.style.overflow = 'auto'; // Re-enable scrolling
        }
    }
}

function renderNews(searchQuery = '') {
    const container = document.getElementById('news-container');
    container.innerHTML = '';

    // Filter by Category first
    let filteredItems = allNews;
    if (currentCategory !== 'all') {
        filteredItems = allNews.filter(item => {
            // Check item category array and map it
            const itemCat = (item.categories && item.categories.length > 0) ? translateCategory(item.categories[0]) : '';
            return itemCat === currentCategory;
        });
    }

    // Filter by Search Query
    if (searchQuery) {
        filteredItems = filteredItems.filter(item =>
            item.title.toLowerCase().includes(searchQuery) ||
            item.description.toLowerCase().includes(searchQuery)
        );
    }

    if (filteredItems.length === 0) {
        container.innerHTML = '<p class="error-msg">কোন খবর পাওয়া যায়নি।</p>';
        return;
    }

    filteredItems.forEach(item => {
        const card = createNewsCard(item);
        container.appendChild(card);
    });

    if (window.feather) feather.replace();
}

function createNewsCard(item) {
    const card = document.createElement('article');
    card.className = 'news-card';
    card.onclick = () => openModal(item); // Open modal on click

    let imageUrl = getImageUrl(item);
    const pubDate = new Date(item.pubDate);
    const timeAgo = getTimeAgo(pubDate);

    // Sanitize Description
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = item.description;
    const textContent = tempDiv.textContent || tempDiv.innerText || '';
    const excerpt = textContent.substring(0, 100) + '...';

    const category = (item.categories && item.categories.length > 0)
        ? translateCategory(item.categories[0])
        : 'সংবাদ';

    card.innerHTML = `
        <div class="card-image-wrapper">
            <img src="${imageUrl}" alt="${item.title}" class="card-image" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&q=80&w=600'">
        </div>
        <div class="card-content">
            <div class="card-tag">${category}</div>
            <h3 class="card-title">${item.title}</h3>
            <p class="card-excerpt">${excerpt}</p>
            <div class="card-footer">
                <span>${timeAgo}</span>
                <span class="read-more">
                    পড়ুন <i data-feather="arrow-right" width="14"></i>
                </span>
            </div>
        </div>
    `;
    return card;
}

function openModal(item) {
    const modal = document.getElementById('newsModal');

    // Inject Content
    document.getElementById('modalTitle').textContent = item.title;
    document.getElementById('modalImage').src = getImageUrl(item);

    const category = (item.categories && item.categories.length > 0)
        ? translateCategory(item.categories[0])
        : 'সংবাদ';
    document.getElementById('modalCategory').textContent = category;

    const pubDate = new Date(item.pubDate);
    document.getElementById('modalDate').textContent = pubDate.toLocaleString('bn-BD');

    document.getElementById('modalLink').href = item.link;

    // Description - Try to use fuller content if available, else description
    // RSS often truncates, but we show what we have in a readable format
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = item.description; // or item.content if available

    // Make it look like a paragraph
    document.getElementById('modalDescription').innerHTML = tempDiv.innerHTML;

    modal.style.display = "block";
    document.body.style.overflow = 'hidden'; // Prevent background scrolling
}

function getImageUrl(item) {
    if (item.enclosure && item.enclosure.link) return item.enclosure.link;
    if (item.thumbnail) return item.thumbnail;

    const text = (item.title + ' ' + (item.categories ? item.categories.join(' ') : '')).toLowerCase();

    if (text.includes('cricket') || text.includes('khela') || text.includes('খেলা') || text.includes('ক্রিকেট')) return 'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&q=80&w=600';
    if (text.includes('football') || text.includes('ফুটবল')) return 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&q=80&w=600';
    if (text.includes('politics') || text.includes('political') || text.includes('রাজনীতি') || text.includes('বিএনপি') || text.includes('আওয়ামী') || text.includes('সরকার')) return 'https://images.unsplash.com/photo-1529108190281-9a4f620bc2d8?auto=format&fit=crop&q=80&w=600';
    if (text.includes('world') || text.includes('international') || text.includes('আন্তর্জাতিক') || text.includes('ট্রাম্প') || text.includes('বাইডেন')) return 'https://images.unsplash.com/photo-1523995462485-65173881501c?auto=format&fit=crop&q=80&w=600';
    if (text.includes('entertainment') || text.includes('movie') || text.includes('cinema') || text.includes('বিনোদন') || text.includes('সিনেম')) return 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&q=80&w=600';
    if (text.includes('economy') || text.includes('bank') || text.includes('অর্থনীতি') || text.includes('টাকা') || text.includes('শেয়ার')) return 'https://images.unsplash.com/photo-1526304640152-d4619684e484?auto=format&fit=crop&q=80&w=600';
    if (text.includes('education') || text.includes('student') || text.includes('শিক্ষা') || text.includes('ছাত্র')) return 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&q=80&w=600';

    // New Categories
    if (text.includes('opinion') || text.includes('মতামত') || text.includes('editorial')) return 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&q=80&w=600'; // Pen/Writing
    if (text.includes('job') || text.includes('chakri') || text.includes('চাকরি') || text.includes('নিয়োগ')) return 'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?auto=format&fit=crop&q=80&w=600'; // Laptop/Work
    if (text.includes('expat') || text.includes('durporobash') || text.includes('প্রবাস') || text.includes('বিদেশ')) return 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&q=80&w=600'; // Airplane/Travel

    return 'https://images.unsplash.com/photo-1586339949916-3e9457bef6d3?auto=format&fit=crop&q=80&w=600';
}

function translateCategory(englishCat) {
    const map = {
        'Bangladesh': 'বাংলাদেশ',
        'International': 'আন্তর্জাতিক',
        'Sports': 'খেলা',
        'Economy': 'অর্থনীতি',
        'Entertainment': 'বিনোদন',
        'Technology': 'প্রযুক্তি',
        'Life': 'জীবনযাপন',
        'Opinion': 'মতামত',
        'Jobs': 'চাকরি',
        'Employment': 'চাকরি'
    };
    return map[englishCat] || englishCat;
}

function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " বছর আগে";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " মাস আগে";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " দিন আগে";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " ঘণ্টা আগে";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " মিনিট আগে";
    return "এইমাত্র";
}

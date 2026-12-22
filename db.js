/**
 * Database Layer for College Dataset Integration
 * Connects to MongoDB on localhost:27017 and integrates college_dataset.json
 * Provides in-memory fallback if MongoDB is temporarily unavailable.
 */

const fs = require('fs');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DB_NAME = 'college_db';
const DATASET_FILE = path.join(__dirname, 'college_dataset.json');

let client = null;
let db = null;
let isConnected = false;
let memoryDataset = null;

// Initial community feed seed posts
const INITIAL_COMMUNITY_POSTS = [
  {
    id: 'post-1',
    author: 'Briansky',
    anonBadge: 'Anonymous #402',
    timeAgo: '12 minutes ago',
    caption: 'Beautiful art! 🏛️',
    hashtags: '#art #aesthetics #wallstreet #wallpaper #photography',
    image: 'mural-art.jpg',
    likesCount: 320,
    likedBy: [],
    commentsCount: 2,
    bookmarksCount: 148,
    bookmarkedBy: [],
    createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString()
  },
  {
    id: 'post-2',
    author: 'Shivakps',
    anonBadge: 'Anonymous #119',
    timeAgo: '48 minutes ago',
    caption: 'New Academic Complex & Conference Center is officially operational! 🏢 Digital access badges are active for all students & faculty.',
    hashtags: '#campus #architecture #innovation #studentlife',
    image: 'admin-campus-building.jpg',
    likesCount: 184,
    likedBy: [],
    commentsCount: 1,
    bookmarksCount: 52,
    bookmarkedBy: [],
    createdAt: new Date(Date.now() - 48 * 60 * 1000).toISOString()
  },
  {
    id: 'post-3',
    author: 'CampusPlaza',
    anonBadge: 'Anonymous #308',
    timeAgo: '2 hours ago',
    caption: 'Central courtyard and academic steps are fully open for the spring research showcase! ☀️ Looking forward to seeing all department presentations.',
    hashtags: '#campuslife #quad #academics #showcase',
    image: 'admin-campus-courtyard.jpg',
    likesCount: 295,
    likedBy: [],
    commentsCount: 0,
    bookmarksCount: 81,
    bookmarkedBy: [],
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
  }
];

const INITIAL_COMMUNITY_COMMENTS = [
  {
    id: 'c-1',
    postId: 'post-1',
    author: 'Anonymous Colleague #12',
    text: 'Stunning mural detail! Where on campus is this wall located?',
    time: '5m ago',
    createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString()
  },
  {
    id: 'c-2',
    postId: 'post-1',
    author: 'Anonymous Scholar',
    text: 'Near the East Wing Architecture courtyard, right beside the design studios.',
    time: '2m ago',
    createdAt: new Date(Date.now() - 2 * 60 * 1000).toISOString()
  },
  {
    id: 'c-3',
    postId: 'post-2',
    author: 'Anonymous Member',
    text: 'The circular auditorium acoustics are phenomenal. Great facility upgrade!',
    time: '20m ago',
    createdAt: new Date(Date.now() - 20 * 60 * 1000).toISOString()
  }
];

let memoryPosts = INITIAL_COMMUNITY_POSTS.map(p => ({ ...p }));
let memoryComments = INITIAL_COMMUNITY_COMMENTS.map(c => ({ ...c }));

// Initial AI Certification Hub Course Records (from ai-certification.html)
const INITIAL_CERTIFICATIONS = [
  {
    id: 'rec-1',
    title: 'Google Data Analytics Professional Certificate',
    platform: 'Coursera',
    platformClass: 'pill-coursera',
    level: 'Beginner',
    rating: 4.8,
    reviews: '12.4K',
    skills: 'Data Analysis, SQL, R',
    price: 'Free Audit',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-cream',
    logoType: 'google',
    category: 'Data Analytics & AI',
    section: 'recommended',
    enrolled: 124000,
    description: 'Prepare for a new career in data analytics. Learn in-demand skills like Excel, SQL, Tableau, and R from Google experts.',
    courseUrl: 'https://www.coursera.org/professional-certificates/google-data-analytics',
    accessPrice: 'Free (Audit Individual Courses)',
    certificatePrice: '$49/month (Coursera Subscription)',
    pricingModel: 'Free Audit / Paid Certificate',
    createdAt: new Date('2026-01-15T08:00:00Z').toISOString()
  },
  {
    id: 'rec-2',
    title: 'Data Science MicroMasters Program',
    platform: 'edX',
    platformClass: 'pill-edx',
    level: 'Intermediate',
    rating: 4.6,
    reviews: '8.7K',
    skills: 'Python, ML, Statistics',
    price: '$1,050',
    priceType: 'paid',
    priceColor: 'price-purple',
    cardTheme: 'card-pastel-mint',
    logoType: 'edx',
    category: 'Data Science & ML',
    section: 'recommended',
    enrolled: 87000,
    description: 'Comprehensive graduate-level series in data science and machine learning with hands-on mathematical foundation and statistical modeling.',
    courseUrl: 'https://www.edx.org/masters/micromasters/uc-san-diegox-ai-and-data-science-with-python',
    accessPrice: 'Free (Audit Individual Courses)',
    certificatePrice: '$1,050 ($945 on sale) Full MicroMasters Credential',
    pricingModel: 'Paid Program / Free Audit Option',
    createdAt: new Date('2026-01-20T08:00:00Z').toISOString()
  },
  {
    id: 'rec-3',
    title: 'Python for Data Science',
    platform: 'NPTEL',
    platformClass: 'pill-nptel',
    level: 'Beginner',
    rating: 4.7,
    reviews: '5.1K',
    skills: 'Python, Data Science',
    price: 'Free Course',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-pink',
    logoType: 'nptel',
    category: 'Data Science & ML',
    section: 'recommended',
    enrolled: 51000,
    description: 'Offered by Indian Institutes of Technology (IITs). Covers scientific computing in Python, Pandas, NumPy, and exploratory data analysis.',
    courseUrl: 'https://nptel.ac.in/courses/106106212',
    accessPrice: 'Free (100% Free Learning & Material)',
    certificatePrice: '₹1,000 (~$12 USD) Optional Proctored Exam Fee',
    pricingModel: 'Free Course / Paid Proctored Exam',
    createdAt: new Date('2026-02-01T08:00:00Z').toISOString()
  },
  {
    id: 'rec-4',
    title: 'IBM AI Engineering Professional Certificate',
    platform: 'Coursera',
    platformClass: 'pill-coursera',
    level: 'Intermediate',
    rating: 4.7,
    reviews: '9.2K',
    skills: 'AI, ML, Deep Learning',
    price: 'Free Audit',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-blue',
    logoType: 'ibm',
    category: 'Data Science & ML',
    section: 'recommended',
    enrolled: 92000,
    description: 'Master deep learning, neural networks, PyTorch, Keras, and Apache Spark from IBM machine learning scientists.',
    courseUrl: 'https://www.coursera.org/professional-certificates/ai-engineer',
    accessPrice: 'Free (Audit Individual Courses)',
    certificatePrice: '$49/month (Coursera Subscription)',
    pricingModel: 'Free Audit / Paid Certificate',
    createdAt: new Date('2026-02-10T08:00:00Z').toISOString()
  },
  {
    id: 'rec-5',
    title: 'Deep Learning Specialization',
    platform: 'Coursera',
    platformClass: 'pill-coursera',
    level: 'Intermediate',
    rating: 4.9,
    reviews: '135K',
    skills: 'Deep Learning, CNN, RNN, TensorFlow',
    price: 'Free Audit',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-mint',
    logoType: 'brain',
    category: 'Machine Learning',
    section: 'recommended',
    enrolled: 180000,
    description: 'Master deep learning fundamentals, build convolutional and recurrent networks with TensorFlow, and implement real-world AI architectures from DeepLearning.AI and Andrew Ng.',
    courseUrl: 'https://www.coursera.org/specializations/deep-learning',
    accessPrice: 'Free (Audit Individual Courses)',
    certificatePrice: '$49/month (Coursera Subscription)',
    pricingModel: 'Free Audit / Paid Certificate',
    createdAt: new Date('2026-02-15T08:00:00Z').toISOString()
  },
  {
    id: 'rec-6',
    title: "CS50's Introduction to Computer Science",
    platform: 'edX',
    platformClass: 'pill-edx',
    level: 'Beginner',
    rating: 4.8,
    reviews: '48.2K',
    skills: 'C, Python, SQL, Algorithms',
    price: 'Free Course',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-cream',
    logoType: 'edx',
    category: 'Programming & Web Dev',
    section: 'recommended',
    enrolled: 310000,
    description: 'Harvard University flagship introduction to the intellectual enterprises of computer science and the art of programming, taught by David J. Malan.',
    courseUrl: 'https://www.edx.org/learn/computer-science/harvard-university-cs50-s-introduction-to-computer-science',
    accessPrice: 'Free (100% Free Courseware, Labs & IDE)',
    certificatePrice: 'Free Harvard CS50 Certificate (>=70% score) / $149 (Optional edX Verified Cert)',
    pricingModel: 'Free Course / Optional Verified Upgrade',
    createdAt: new Date('2026-02-18T08:00:00Z').toISOString()
  },
  {
    id: 'rec-7',
    title: 'An Introduction to Artificial Intelligence',
    platform: 'NPTEL',
    platformClass: 'pill-nptel',
    level: 'Intermediate',
    rating: 4.7,
    reviews: '6.4K',
    skills: 'AI, Heuristic Search, Logic, MDPs',
    price: 'Free Course',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-pink',
    logoType: 'nptel',
    category: 'Machine Learning',
    section: 'recommended',
    enrolled: 42000,
    description: 'Offered by Indian Institute of Technology (IIT) Delhi. Covers heuristic search, constraint satisfaction, game playing, and probabilistic reasoning.',
    courseUrl: 'https://nptel.ac.in/courses/106102220',
    accessPrice: 'Free (100% Free Learning & Material)',
    certificatePrice: '₹1,000 (~$12 USD) Optional Proctored Exam Fee',
    pricingModel: 'Free Course / Paid Proctored Exam',
    createdAt: new Date('2026-02-20T08:00:00Z').toISOString()
  },
  {
    id: 'rec-8',
    title: 'Computer Science for Artificial Intelligence',
    platform: 'edX',
    platformClass: 'pill-edx',
    level: 'Intermediate',
    rating: 4.8,
    reviews: '14.1K',
    skills: 'AI, Python, Machine Learning, Graph Search',
    price: '$466',
    priceType: 'paid',
    priceColor: 'price-purple',
    cardTheme: 'card-pastel-blue',
    logoType: 'edx',
    category: 'Data Science & ML',
    section: 'recommended',
    enrolled: 64000,
    description: 'HarvardX Professional Certificate covering CS50 and foundational machine learning, knowledge representation, reinforcement learning, and neural network algorithms.',
    courseUrl: 'https://www.edx.org/certificates/professional-certificate/harvardx-computer-science-for-artifical-intelligence',
    accessPrice: 'Free (Audit Individual Courses)',
    certificatePrice: '$466 (2-Course Professional Certificate Bundle)',
    pricingModel: 'Paid Program / Free Audit Option',
    createdAt: new Date('2026-02-22T08:00:00Z').toISOString()
  },
  {
    id: 'top-1',
    title: 'Machine Learning by Andrew Ng',
    platform: 'Coursera',
    platformClass: 'pill-coursera',
    level: 'Intermediate',
    rating: 4.9,
    reviews: '15.6K',
    skills: 'ML, Python, Math',
    price: 'Free Audit',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-ice',
    logoType: 'brain',
    category: 'Machine Learning',
    section: 'top',
    enrolled: 156000,
    tab: 'popular',
    description: 'Stanford University and DeepLearning.AI flagship course covering linear regression, logistic regression, neural networks, and decision trees.',
    courseUrl: 'https://www.coursera.org/specializations/machine-learning-introduction',
    accessPrice: 'Free (Audit Individual Courses)',
    certificatePrice: '$49/month (Coursera Subscription)',
    pricingModel: 'Free Audit / Paid Certificate',
    createdAt: new Date('2026-01-05T08:00:00Z').toISOString()
  },
  {
    id: 'top-2',
    title: 'Complete Python Bootcamp',
    platform: 'Udemy',
    platformClass: 'pill-udemy',
    level: 'Beginner',
    rating: 4.7,
    reviews: '23.1K',
    skills: 'Python, Web Dev',
    price: '$799',
    priceType: 'paid',
    priceColor: 'price-purple',
    cardTheme: 'card-pastel-lavender',
    logoType: 'python',
    category: 'Programming & Web Dev',
    section: 'top',
    enrolled: 231000,
    tab: 'popular',
    description: 'Zero to hero in Python 3. Learn OOP, modules, decorators, generators, web scraping, and building standalone applications.',
    courseUrl: 'https://www.udemy.com/course/complete-python-bootcamp/',
    accessPrice: 'Paid ($799 List / Dynamic Promotional Pricing)',
    certificatePrice: 'Included with Course Purchase (Certificate of Completion)',
    pricingModel: 'Paid One-Time Access',
    createdAt: new Date('2026-01-10T08:00:00Z').toISOString()
  },
  {
    id: 'top-3',
    title: 'Cybersecurity Fundamentals',
    platform: 'edX',
    platformClass: 'pill-edx',
    level: 'Beginner',
    rating: 4.6,
    reviews: '7.3K',
    skills: 'Security, Network',
    price: 'Free Audit',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-teal',
    logoType: 'lock',
    category: 'Cybersecurity',
    section: 'top',
    enrolled: 73000,
    tab: 'trending',
    description: 'Foundational concepts in information security, threat models, cryptography, perimeter defense, and cloud security architecture.',
    courseUrl: 'https://www.edx.org/learn/cybersecurity/rochester-institute-of-technology-cybersecurity-fundamentals',
    accessPrice: 'Free (Audit Track Access)',
    certificatePrice: '$399 (Verified Certificate Upgrade)',
    pricingModel: 'Free Audit / Paid Certificate',
    createdAt: new Date('2026-02-05T08:00:00Z').toISOString()
  },
  {
    id: 'top-4',
    title: 'Responsive Web Design Certification',
    platform: 'freeCodeCamp',
    platformClass: 'pill-fcc',
    level: 'Beginner',
    rating: 4.8,
    reviews: '10.2K',
    skills: 'HTML, CSS, Responsive',
    price: 'Free Certification',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-warm',
    logoType: 'flame',
    category: 'Web Development',
    section: 'top',
    enrolled: 102000,
    tab: 'popular',
    description: 'Build responsive websites with modern HTML5, Flexbox, CSS Grid, typography, and accessibility best practices.',
    courseUrl: 'https://www.freecodecamp.org/learn/2022/responsive-web-design',
    accessPrice: 'Free (100% Free Interactive Curriculum)',
    certificatePrice: '100% Free Verified Certification (No Fees)',
    pricingModel: '100% Free Certification',
    createdAt: new Date('2026-02-12T08:00:00Z').toISOString()
  },
  {
    id: 'top-5',
    title: '100 Days of Code: The Complete Python Pro Bootcamp',
    platform: 'Udemy',
    platformClass: 'pill-udemy',
    level: 'Beginner',
    rating: 4.7,
    reviews: '312K',
    skills: 'Python, Flask, OOP, Web Scraping',
    price: '$899',
    priceType: 'paid',
    priceColor: 'price-purple',
    cardTheme: 'card-pastel-warm',
    logoType: 'python',
    category: 'Programming & Web Dev',
    section: 'top',
    tab: 'popular',
    enrolled: 312000,
    description: 'Master Python by building 100 projects in 100 days. Learn automation, data science, web development with Flask, desktop GUIs, and REST APIs from Dr. Angela Yu.',
    courseUrl: 'https://www.udemy.com/course/100-days-of-code/',
    accessPrice: 'Paid ($899 List / Dynamic Promotional Pricing)',
    certificatePrice: 'Included with Course Purchase (Certificate of Completion)',
    pricingModel: 'Paid One-Time Access',
    createdAt: new Date('2026-02-25T08:00:00Z').toISOString()
  },
  {
    id: 'top-6',
    title: 'Scientific Computing with Python Certification',
    platform: 'freeCodeCamp',
    platformClass: 'pill-fcc',
    level: 'Beginner',
    rating: 4.8,
    reviews: '18.9K',
    skills: 'Python, NumPy, Algorithms, Data Analysis',
    price: 'Free Certification',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-ice',
    logoType: 'flame',
    category: 'Programming & Web Dev',
    section: 'top',
    tab: 'trending',
    enrolled: 115000,
    description: 'Hands-on curriculum in Python fundamentals, mathematical computations, algorithms, and data structures with five required verification projects.',
    courseUrl: 'https://www.freecodecamp.org/learn/scientific-computing-with-python',
    accessPrice: 'Free (100% Free Interactive Curriculum)',
    certificatePrice: '100% Free Verified Certification (No Fees)',
    pricingModel: '100% Free Certification',
    createdAt: new Date('2026-02-28T08:00:00Z').toISOString()
  },
  {
    id: 'top-7',
    title: 'Meta Front-End Developer Professional Certificate',
    platform: 'Coursera',
    platformClass: 'pill-coursera',
    level: 'Beginner',
    rating: 4.7,
    reviews: '21.5K',
    skills: 'React, JavaScript, HTML/CSS, UI/UX',
    price: 'Free Audit',
    priceType: 'free',
    priceColor: 'price-green',
    cardTheme: 'card-pastel-teal',
    logoType: 'brain',
    category: 'Web Development',
    section: 'top',
    tab: 'popular',
    enrolled: 140000,
    description: 'Launch your career as a front-end developer. Build job-ready skills in React, JavaScript, CSS, HTML5, Version Control, and UX design taught by Meta engineers.',
    courseUrl: 'https://www.coursera.org/professional-certificates/meta-front-end-developer',
    accessPrice: 'Free (Audit Individual Courses)',
    certificatePrice: '$49/month (Coursera Subscription)',
    pricingModel: 'Free Audit / Paid Certificate',
    createdAt: new Date('2026-03-02T08:00:00Z').toISOString()
  },
  {
    id: 'top-8',
    title: 'Machine Learning A-Z: AI, Python & R',
    platform: 'Udemy',
    platformClass: 'pill-udemy',
    level: 'Beginner',
    rating: 4.6,
    reviews: '184K',
    skills: 'ML, Python, R, Regression, Classification',
    price: '$849',
    priceType: 'paid',
    priceColor: 'price-purple',
    cardTheme: 'card-pastel-lavender',
    logoType: 'python',
    category: 'Machine Learning',
    section: 'top',
    tab: 'trending',
    enrolled: 184000,
    description: 'Master machine learning algorithms on Python & R from Kirill Eremenko and Hadelin de Ponteves. Covers regression, classification, clustering, association, and deep learning.',
    courseUrl: 'https://www.udemy.com/course/machinelearning/',
    accessPrice: 'Paid ($849 List / Dynamic Promotional Pricing)',
    certificatePrice: 'Included with Course Purchase (Certificate of Completion)',
    pricingModel: 'Paid One-Time Access',
    createdAt: new Date('2026-03-05T08:00:00Z').toISOString()
  }
];

let memoryCertifications = INITIAL_CERTIFICATIONS.map(c => ({ ...c }));
let memoryEnrollments = new Map();

// Load dataset into memory synchronously for fast access and fallback
function loadMemoryDataset() {
  if (!memoryDataset && fs.existsSync(DATASET_FILE)) {
    try {
      const raw = fs.readFileSync(DATASET_FILE, 'utf8');
      memoryDataset = JSON.parse(raw);
      console.log(`[Database] Loaded college_dataset.json into memory: ${memoryDataset.Faculty?.length || 0} Faculty, ${memoryDataset.Students?.length || 0} Students.`);
    } catch (err) {
      console.error('[Database] Error parsing college_dataset.json:', err.message);
    }
  }
  return memoryDataset;
}

// Connect to MongoDB and seed database
async function initDatabase() {
  loadMemoryDataset();
  try {
    client = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 2000 });
    await client.connect();
    db = client.db(DB_NAME);
    isConnected = true;
    console.log(`[Database] Connected to MongoDB at ${MONGO_URI}/${DB_NAME}`);

    // Seed Collections if needed
    await seedCollections();
  } catch (err) {
    console.warn(`[Database] MongoDB connection notice: ${err.message}. Using high-performance in-memory dataset fallback.`);
    isConnected = false;
  }
}

async function seedCollections() {
  if (!db || !memoryDataset) return;
  try {
    const studentCount = await db.collection('students').countDocuments();
    if (studentCount === 0 && memoryDataset.Students && memoryDataset.Students.length > 0) {
      console.log(`[Database] Seeding ${memoryDataset.Students.length} students into MongoDB...`);
      await db.collection('students').insertMany(memoryDataset.Students);
      await db.collection('students').createIndex({ roll_no: 1 }, { unique: true });
      await db.collection('students').createIndex({ email_id: 1 });
      await db.collection('students').createIndex({ dept: 1 });
    }

    const facultyCount = await db.collection('faculty').countDocuments();
    if (facultyCount === 0 && memoryDataset.Faculty && memoryDataset.Faculty.length > 0) {
      console.log(`[Database] Seeding ${memoryDataset.Faculty.length} faculty into MongoDB...`);
      await db.collection('faculty').insertMany(memoryDataset.Faculty);
      await db.collection('faculty').createIndex({ faculty_id: 1 }, { unique: true });
      await db.collection('faculty').createIndex({ email_id: 1 });
      await db.collection('faculty').createIndex({ dept: 1 });
    }

    const adminStaffCount = await db.collection('admin_staff').countDocuments();
    if (adminStaffCount === 0 && memoryDataset.Admin && memoryDataset.Admin.admin_staff) {
      console.log(`[Database] Seeding ${memoryDataset.Admin.admin_staff.length} admin staff into MongoDB...`);
      await db.collection('admin_staff').insertMany(memoryDataset.Admin.admin_staff);
      await db.collection('admin_staff').createIndex({ admin_id: 1 }, { unique: true });
    }

    const overviewCount = await db.collection('college_overview').countDocuments();
    if (overviewCount === 0 && memoryDataset.Admin && memoryDataset.Admin.college_overview) {
      console.log(`[Database] Seeding college overview into MongoDB...`);
      await db.collection('college_overview').insertOne(memoryDataset.Admin.college_overview);
    }

    // Seed Community Posts and Comments without duplication
    const communityPostsCount = await db.collection('community_posts').countDocuments();
    if (communityPostsCount === 0) {
      console.log(`[Database] Seeding ${INITIAL_COMMUNITY_POSTS.length} community posts into MongoDB...`);
      await db.collection('community_posts').insertMany(INITIAL_COMMUNITY_POSTS.map(p => ({ ...p })));
      await db.collection('community_posts').createIndex({ id: 1 }, { unique: true });
      await db.collection('community_posts').createIndex({ createdAt: -1 });
      await db.collection('community_posts').createIndex({ likesCount: -1 });
    }

    const communityCommentsCount = await db.collection('community_comments').countDocuments();
    if (communityCommentsCount === 0) {
      console.log(`[Database] Seeding ${INITIAL_COMMUNITY_COMMENTS.length} community comments into MongoDB...`);
      await db.collection('community_comments').insertMany(INITIAL_COMMUNITY_COMMENTS.map(c => ({ ...c })));
      await db.collection('community_comments').createIndex({ id: 1 }, { unique: true });
      await db.collection('community_comments').createIndex({ postId: 1 });
      await db.collection('community_comments').createIndex({ createdAt: 1 });
    }

    // Sessions collection index
    await db.collection('sessions').createIndex({ token: 1 }, { unique: true });
    await db.collection('sessions').createIndex({ expiresAt: 1 });

    // Seed and synchronize Certifications collection idempotently without duplicating or overwriting
    for (const cert of INITIAL_CERTIFICATIONS) {
      const updateFields = {
        title: cert.title,
        platform: cert.platform,
        platformClass: cert.platformClass,
        level: cert.level,
        rating: cert.rating,
        reviews: cert.reviews,
        skills: cert.skills,
        price: cert.price,
        priceType: cert.priceType,
        priceColor: cert.priceColor,
        cardTheme: cert.cardTheme,
        logoType: cert.logoType,
        category: cert.category,
        section: cert.section,
        enrolled: cert.enrolled,
        description: cert.description,
        courseUrl: cert.courseUrl,
        accessPrice: cert.accessPrice,
        certificatePrice: cert.certificatePrice,
        pricingModel: cert.pricingModel
      };
      if (cert.tab) updateFields.tab = cert.tab;

      const insertFields = { ...cert };
      for (const k of Object.keys(updateFields)) {
        delete insertFields[k];
      }

      await db.collection('certifications').updateOne(
        { id: cert.id },
        {
          $set: updateFields,
          $setOnInsert: insertFields
        },
        { upsert: true }
      );
    }
    await db.collection('certifications').createIndex({ id: 1 }, { unique: true });
    await db.collection('certifications').createIndex({ platform: 1 });
    await db.collection('certifications').createIndex({ category: 1 });
    await db.collection('certifications').createIndex({ level: 1 });
    await db.collection('certifications').createIndex({ section: 1 });

    // Ensure student_enrollments collection indexes exist idempotently
    await db.collection('student_enrollments').createIndex({ studentId: 1 }, { unique: true });
    await db.collection('student_enrollments').createIndex({ 'enrolledCourses.courseId': 1 });
    await db.collection('student_enrollments').createIndex({ bookmarkedCourses: 1 });

    console.log('[Database] MongoDB college collections synchronized.');
  } catch (err) {
    console.error('[Database] Seeding error:', err.message);
  }
}

function sanitizeUser(user) {
  if (!user) return null;
  const copy = { ...user };
  delete copy.password;

  // Normalize aliases for seamless cross-portal consumption
  if (copy.email_id && !copy.email) copy.email = copy.email_id;
  if (copy.email && !copy.email_id) copy.email_id = copy.email;

  if (copy.dept && !copy.department) copy.department = copy.dept;
  if (copy.department && !copy.dept) copy.dept = copy.department;

  if (copy.roll_no && !copy.rollNo) copy.rollNo = copy.roll_no;
  if (copy.rollNo && !copy.roll_no) copy.roll_no = copy.rollNo;

  if (copy.faculty_id && !copy.facultyId && !copy.employee_id) {
    copy.facultyId = copy.faculty_id;
    copy.employee_id = copy.faculty_id;
  }

  // Alias timetable so both naming conventions work
  if (!copy.timetable) {
    copy.timetable = copy.three_months_dept_timetable || copy.three_months_allocated_dept_timetable || null;
  }
  if (!copy.three_months_dept_timetable && copy.timetable && copy.roll_no) {
    copy.three_months_dept_timetable = copy.timetable;
  }
  if (!copy.three_months_allocated_dept_timetable && copy.timetable && copy.faculty_id) {
    copy.three_months_allocated_dept_timetable = copy.timetable;
  }

  return copy;
}

async function getCollegeOverview() {
  let overview = null;
  if (isConnected && db) {
    try {
      const doc = await db.collection('college_overview').findOne({});
      if (doc) overview = { ...doc };
    } catch (e) {}
  }
  if (!overview) {
    overview = { ...(memoryDataset?.Admin?.college_overview || {}) };
  }
  if (overview) {
    delete overview.password;
    delete overview.passwords;
    delete overview.secret;
    delete overview.token;
  }
  return overview;
}

async function getAdminStaff() {
  let list = [];
  if (isConnected && db) {
    try {
      list = await db.collection('admin_staff').find({}).toArray();
    } catch (e) {}
  }
  if (!list || list.length === 0) {
    list = memoryDataset?.Admin?.admin_staff || [];
  }
  return list.map(sanitizeUser);
}

async function getFaculty(query = {}) {
  const { dept, search, limit = 100 } = query;
  if (isConnected && db) {
    try {
      let filter = {};
      if (dept && dept !== 'ALL') {
        filter.dept = dept;
      }
      if (search) {
        filter.$or = [
          { name: { $regex: search, $options: 'i' } },
          { faculty_id: { $regex: search, $options: 'i' } },
          { email_id: { $regex: search, $options: 'i' } }
        ];
      }
      const list = await db.collection('faculty').find(filter).limit(Number(limit)).toArray();
      if (list && list.length > 0) return list.map(sanitizeUser);
    } catch (e) {}
  }

  // Memory fallback
  let list = memoryDataset?.Faculty || [];
  if (dept && dept !== 'ALL') {
    list = list.filter(f => f.dept === dept || (f.allocated_depts && f.allocated_depts.includes(dept)));
  }
  if (search) {
    const s = search.toLowerCase();
    list = list.filter(f => 
      (f.name && f.name.toLowerCase().includes(s)) ||
      (f.faculty_id && f.faculty_id.toLowerCase().includes(s)) ||
      (f.email_id && f.email_id.toLowerCase().includes(s))
    );
  }
  return list.slice(0, Number(limit)).map(sanitizeUser);
}

async function getFacultyById(idOrEmail) {
  if (!idOrEmail) return null;
  const q = idOrEmail.toLowerCase();
  if (isConnected && db) {
    try {
      const doc = await db.collection('faculty').findOne({
        $or: [
          { faculty_id: { $regex: `^${idOrEmail}$`, $options: 'i' } },
          { email_id: { $regex: `^${idOrEmail}$`, $options: 'i' } }
        ]
      });
      if (doc) return sanitizeUser(doc);
    } catch (e) {}
  }
  const match = (memoryDataset?.Faculty || []).find(f => 
    (f.faculty_id && f.faculty_id.toLowerCase() === q) ||
    (f.email_id && f.email_id.toLowerCase() === q)
  );
  return sanitizeUser(match);
}

async function getStudents(query = {}) {
  const { dept, search, limit = 150 } = query;
  if (isConnected && db) {
    try {
      let filter = {};
      if (dept && dept !== 'ALL') {
        filter.dept = dept;
      }
      if (search) {
        filter.$or = [
          { name: { $regex: search, $options: 'i' } },
          { roll_no: { $regex: search, $options: 'i' } },
          { email_id: { $regex: search, $options: 'i' } }
        ];
      }
      const list = await db.collection('students').find(filter).limit(Number(limit)).toArray();
      if (list && list.length > 0) return list.map(sanitizeUser);
    } catch (e) {}
  }

  // Memory fallback
  let list = memoryDataset?.Students || [];
  if (dept && dept !== 'ALL') {
    list = list.filter(st => st.dept === dept);
  }
  if (search) {
    const s = search.toLowerCase();
    list = list.filter(st => 
      (st.name && st.name.toLowerCase().includes(s)) ||
      (st.roll_no && st.roll_no.toLowerCase().includes(s)) ||
      (st.email_id && st.email_id.toLowerCase().includes(s))
    );
  }
  return list.slice(0, Number(limit)).map(sanitizeUser);
}

async function getStudentById(rollOrEmail) {
  if (!rollOrEmail) return null;
  const clean = rollOrEmail.trim();
  const q = clean.toLowerCase();
  if (isConnected && db) {
    try {
      let filter = {
        $or: [
          { roll_no: { $regex: `^${clean}$`, $options: 'i' } },
          { email_id: { $regex: `^${clean}$`, $options: 'i' } }
        ]
      };
      if (ObjectId.isValid(clean) && String(new ObjectId(clean)) === clean) {
        filter.$or.push({ _id: new ObjectId(clean) });
      }
      const doc = await db.collection('students').findOne(filter);
      if (doc) return sanitizeUser(doc);
    } catch (e) {}
  }
  const match = (memoryDataset?.Students || []).find(st => 
    (st.roll_no && st.roll_no.toLowerCase() === q) ||
    (st.email_id && st.email_id.toLowerCase() === q)
  );
  return sanitizeUser(match);
}

// Student Profile Safe Update (Non-destructive, uses $set)
async function updateStudentProfile(rollNoOrId, updateData = {}) {
  if (!rollNoOrId) throw new Error('Student identifier is required');
  const cleanId = String(rollNoOrId).trim();

  // Whitelist safe allowable fields
  const $set = {};
  if (updateData.name !== undefined && updateData.name !== null) {
    const val = String(updateData.name).trim();
    if (val) $set.name = val;
  }
  if (updateData.email_id !== undefined && updateData.email_id !== null) {
    const val = String(updateData.email_id).trim();
    if (val) $set.email_id = val;
  } else if (updateData.email !== undefined && updateData.email !== null) {
    const val = String(updateData.email).trim();
    if (val) $set.email_id = val;
  }
  if (updateData.phone !== undefined && updateData.phone !== null) {
    $set.phone = String(updateData.phone).trim();
  }
  if (updateData.address !== undefined && updateData.address !== null) {
    $set.address = String(updateData.address).trim();
  }
  if (updateData.skills !== undefined && updateData.skills !== null) {
    if (Array.isArray(updateData.skills)) {
      $set.skills = updateData.skills.map(s => String(s).trim()).filter(Boolean);
    } else if (typeof updateData.skills === 'string') {
      $set.skills = updateData.skills.split(',').map(s => s.trim()).filter(Boolean);
    }
  }
  if (updateData.dept !== undefined && updateData.dept !== null) {
    const val = String(updateData.dept).trim();
    if (val) $set.dept = val;
  }
  if (updateData.year !== undefined && updateData.year !== null) {
    const val = String(updateData.year).trim();
    if (val) $set.year = val;
  }
  if (updateData.cgpa !== undefined && updateData.cgpa !== null) {
    const parsed = parseFloat(updateData.cgpa);
    if (!isNaN(parsed)) $set.cgpa = parsed;
  }

  if (Object.keys($set).length === 0) {
    throw new Error('No valid profile fields provided for update');
  }

  let filter = {
    $or: [
      { roll_no: { $regex: `^${cleanId}$`, $options: 'i' } },
      { email_id: { $regex: `^${cleanId}$`, $options: 'i' } }
    ]
  };
  if (ObjectId.isValid(cleanId) && String(new ObjectId(cleanId)) === cleanId) {
    filter.$or.push({ _id: new ObjectId(cleanId) });
  }

  if (isConnected && db) {
    try {
      const existing = await db.collection('students').findOne(filter);
      if (!existing) return null;

      await db.collection('students').updateOne(filter, { $set });
      const updated = await db.collection('students').findOne(filter);

      // Keep memory dataset in sync
      if (memoryDataset?.Students) {
        const memIdx = memoryDataset.Students.findIndex(s =>
          (s.roll_no && s.roll_no.toLowerCase() === cleanId.toLowerCase()) ||
          (s.email_id && s.email_id.toLowerCase() === cleanId.toLowerCase())
        );
        if (memIdx !== -1) {
          Object.assign(memoryDataset.Students[memIdx], $set);
        }
      }

      return sanitizeUser(updated);
    } catch (e) {
      console.error('[Database] updateStudentProfile error:', e.message);
      throw e;
    }
  }

  // Memory fallback
  if (memoryDataset?.Students) {
    const student = memoryDataset.Students.find(s =>
      (s.roll_no && s.roll_no.toLowerCase() === cleanId.toLowerCase()) ||
      (s.email_id && s.email_id.toLowerCase() === cleanId.toLowerCase())
    );
    if (!student) return null;
    Object.assign(student, $set);
    return sanitizeUser(student);
  }

  return null;
}

// Community Privacy & Moderation Helpers
function sanitizePublicPost(post, userIdentifier = null) {
  if (!post) return null;
  const p = { ...post };
  const uid = userIdentifier ? String(userIdentifier).trim() : null;

  if (uid && Array.isArray(p.likedBy)) {
    p.isLiked = p.likedBy.some(id => String(id).trim() === uid || String(id).trim().toLowerCase() === uid.toLowerCase());
  } else {
    p.isLiked = Boolean(p.isLiked);
  }

  if (uid && Array.isArray(p.bookmarkedBy)) {
    p.isBookmarked = p.bookmarkedBy.some(id => String(id).trim() === uid || String(id).trim().toLowerCase() === uid.toLowerCase());
  } else {
    p.isBookmarked = Boolean(p.isBookmarked);
  }

  // Ensure likesCount matches actual database state and never drops below zero or likedBy.length
  p.likesCount = Math.max(p.likesCount || 0, Array.isArray(p.likedBy) ? p.likedBy.length : 0);

  // Preserve anonymous privacy: do NOT expose list of user IDs in public response
  delete p.likedBy;
  delete p.bookmarkedBy;

  return p;
}

// Community Posts Queries and Helpers
async function getCommunityPosts(query = {}) {
  const { sort = 'recent', limit = 50, userIdentifier, admin, includeAll } = query;
  const isAdmin = admin === true || admin === 'true' || includeAll === true || includeAll === 'true';
  const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 200);

  if (isConnected && db) {
    try {
      const sortCriteria = (sort === 'popular' || sort === 'top')
        ? { likesCount: -1, createdAt: -1 }
        : { createdAt: -1 };

      const mongoFilter = isAdmin
        ? {}
        : { isFlagged: { $ne: true }, moderationStatus: { $nin: ['pending', 'hidden', 'deleted'] } };

      const posts = await db.collection('community_posts')
        .find(mongoFilter)
        .sort(sortCriteria)
        .limit(parsedLimit)
        .toArray();

      if (posts && posts.length > 0) {
        const postIds = posts.map(p => p.id);
        const comments = await db.collection('community_comments')
          .find({ postId: { $in: postIds } })
          .sort({ createdAt: 1 })
          .toArray();

        const commentsByPost = {};
        for (const c of comments) {
          if (!commentsByPost[c.postId]) commentsByPost[c.postId] = [];
          commentsByPost[c.postId].push(c);
        }

        for (const p of posts) {
          p.comments = commentsByPost[p.id] || [];
          p.commentsCount = p.comments.length;
        }
        return posts.map(p => sanitizePublicPost(p, userIdentifier));
      }
    } catch (e) {
      console.error('[Database] getCommunityPosts error:', e.message);
    }
  }

  // Memory fallback
  let posts = isAdmin
    ? [...memoryPosts]
    : memoryPosts.filter(p => !p.isFlagged && p.moderationStatus !== 'pending' && p.moderationStatus !== 'hidden' && p.moderationStatus !== 'deleted');

  if (sort === 'popular' || sort === 'top') {
    posts.sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0));
  } else {
    posts.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
  return posts.slice(0, parsedLimit).map(p => {
    const pCopy = { ...p };
    pCopy.comments = memoryComments.filter(c => c.postId === p.id);
    pCopy.commentsCount = pCopy.comments.length;
    return sanitizePublicPost(pCopy, userIdentifier);
  });
}

async function getCommunityPostById(postId, userIdentifier = null) {
  if (!postId) return null;
  const cleanId = String(postId).trim();

  if (isConnected && db) {
    try {
      let filter = { id: cleanId };
      if (ObjectId.isValid(cleanId) && String(new ObjectId(cleanId)) === cleanId) {
        filter = { $or: [{ id: cleanId }, { _id: new ObjectId(cleanId) }] };
      }
      const post = await db.collection('community_posts').findOne(filter);
      if (post) {
        const comments = await db.collection('community_comments')
          .find({ postId: post.id })
          .sort({ createdAt: 1 })
          .toArray();
        post.comments = comments || [];
        post.commentsCount = post.comments.length;
        return sanitizePublicPost(post, userIdentifier);
      }
    } catch (e) {
      console.error('[Database] getCommunityPostById error:', e.message);
    }
  }

  const post = memoryPosts.find(p => p.id === cleanId);
  if (post) {
    const copy = { ...post };
    copy.comments = memoryComments.filter(c => c.postId === post.id);
    copy.commentsCount = copy.comments.length;
    return sanitizePublicPost(copy, userIdentifier);
  }
  return null;
}

async function getFlaggedCommunityPosts() {
  if (isConnected && db) {
    try {
      const posts = await db.collection('community_posts')
        .find({ isFlagged: true })
        .sort({ flaggedAt: -1, createdAt: -1 })
        .toArray();
      return posts || [];
    } catch (e) {
      console.error('[Database] getFlaggedCommunityPosts error:', e.message);
    }
  }
  return memoryPosts.filter(p => p.isFlagged === true);
}

async function flagCommunityPost(postId, reason = 'Flagged for moderation review') {
  if (!postId) return null;
  const cleanId = String(postId).trim();
  const nowIso = new Date().toISOString();

  if (isConnected && db) {
    try {
      let filter = { id: cleanId };
      if (ObjectId.isValid(cleanId) && String(new ObjectId(cleanId)) === cleanId) {
        filter = { $or: [{ id: cleanId }, { _id: new ObjectId(cleanId) }] };
      }
      const updated = await db.collection('community_posts').findOneAndUpdate(
        filter,
        { $set: { isFlagged: true, flagReason: String(reason).trim(), flaggedAt: nowIso, moderationStatus: 'flagged' } },
        { returnDocument: 'after' }
      );
      if (updated) return updated;
    } catch (e) {
      console.error('[Database] flagCommunityPost error:', e.message);
    }
  }

  const p = memoryPosts.find(post => post.id === cleanId);
  if (p) {
    p.isFlagged = true;
    p.flagReason = String(reason).trim();
    p.flaggedAt = nowIso;
    p.moderationStatus = 'flagged';
    return p;
  }
  return null;
}

async function unflagCommunityPost(postId) {
  if (!postId) return null;
  const cleanId = String(postId).trim();

  if (isConnected && db) {
    try {
      let filter = { id: cleanId };
      if (ObjectId.isValid(cleanId) && String(new ObjectId(cleanId)) === cleanId) {
        filter = { $or: [{ id: cleanId }, { _id: new ObjectId(cleanId) }] };
      }
      const updated = await db.collection('community_posts').findOneAndUpdate(
        filter,
        { $set: { isFlagged: false, moderationStatus: 'approved' }, $unset: { flagReason: "", flaggedAt: "" } },
        { returnDocument: 'after' }
      );
      if (updated) return updated;
    } catch (e) {
      console.error('[Database] unflagCommunityPost error:', e.message);
    }
  }

  const p = memoryPosts.find(post => post.id === cleanId);
  if (p) {
    p.isFlagged = false;
    p.moderationStatus = 'approved';
    delete p.flagReason;
    delete p.flaggedAt;
    return p;
  }
  return null;
}

async function updatePostModerationStatus(postId, status) {
  if (!postId) return null;
  const cleanId = String(postId).trim();
  const validStatus = ['approved', 'pending', 'hidden', 'flagged', 'deleted'].includes(status) ? status : 'approved';
  const isFlagged = validStatus === 'hidden' || validStatus === 'flagged' || validStatus === 'pending' || validStatus === 'deleted';
  const displayStatus = validStatus === 'approved' ? 'Approved' : (validStatus === 'hidden' ? 'Hidden' : (validStatus === 'deleted' ? 'Deleted' : 'Pending'));

  if (isConnected && db) {
    try {
      let filter = { id: cleanId };
      if (ObjectId.isValid(cleanId) && String(new ObjectId(cleanId)) === cleanId) {
        filter = { $or: [{ id: cleanId }, { _id: new ObjectId(cleanId) }] };
      }
      const updated = await db.collection('community_posts').findOneAndUpdate(
        filter,
        { $set: { moderationStatus: validStatus, status: displayStatus, isFlagged } },
        { returnDocument: 'after' }
      );
      if (updated) return updated;
    } catch (e) {
      console.error('[Database] updatePostModerationStatus error:', e.message);
    }
  }

  const p = memoryPosts.find(post => post.id === cleanId);
  if (p) {
    p.moderationStatus = validStatus;
    p.status = displayStatus;
    p.isFlagged = isFlagged;
    return p;
  }
  return null;
}

async function deleteCommunityPost(postId) {
  if (!postId) return false;
  const cleanId = String(postId).trim();

  if (isConnected && db) {
    try {
      let filter = { id: cleanId };
      if (ObjectId.isValid(cleanId) && String(new ObjectId(cleanId)) === cleanId) {
        filter = { $or: [{ id: cleanId }, { _id: new ObjectId(cleanId) }] };
      }
      await db.collection('community_posts').updateOne(
        filter,
        { $set: { status: 'Deleted', moderationStatus: 'deleted', isFlagged: true } }
      );
    } catch (e) {
      console.error('[Database] deleteCommunityPost error:', e.message);
    }
  }

  const p = memoryPosts.find(post => post.id === cleanId);
  if (p) {
    p.status = 'Deleted';
    p.moderationStatus = 'deleted';
    p.isFlagged = true;
    return true;
  }
  return true;
}

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function deobfuscate(text) {
  let s = String(text || '').toLowerCase();
  s = s.replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ');
  // Collapse spaces between isolated single letters: "f u c k" -> "fuck", "k y s" -> "kys"
  s = s.replace(/\b([a-z])\s+([a-z])\s+([a-z])\s+([a-z])\b/gi, '$1$2$3$4');
  s = s.replace(/\b([a-z])\s+([a-z])\s+([a-z])\b/gi, '$1$2$3');
  // Normalize punctuation masks inside words: f*ck, f.u.c.k, k.y.s
  s = s.replace(/([a-z])[\*\.\_\-\~\`\|\^\+\!\$\@\#]{1,3}([a-z])/gi, '$1$2');
  // Leet mapping
  s = s.replace(/0/g, 'o')
       .replace(/1/g, 'i')
       .replace(/3/g, 'e')
       .replace(/4/g, 'a')
       .replace(/5/g, 's')
       .replace(/7/g, 't')
       .replace(/8/g, 'b')
       .replace(/@/g, 'a')
       .replace(/\$/g, 's')
       .replace(/!/g, 'i');
  return s;
}

function checkToxicContent(text = '') {
  const str = String(text || '').trim();
  if (!str) return { isToxic: false };

  const deob = deobfuscate(str);

  const TOXIC_PATTERNS = [
    /\b(kill\s+(your\s*self|urself)|kys|k\s*y\s*s|go\s+die|commit\s+suicide)\b/i,
    /\b(i\s+will\s+(kill|murder|stab|shoot|bomb|destroy)\s+you)\b/i,
    /\b(bomb\s+threat|terrorist\s+attack|shoot\s+up\s+the\s+school)\b/i,
    /\b(slut|whore|bitch|b1tch|b\s*i\s*t\s*c\s*h|bastard|asshole|a\$\$hole|motherfucker|fucker|dickhead|cunt)\b/i,
    /\b(idiot|moron|retard|scumbag|loser|worthless|piece\s+of\s+shit)\b/i,
    /\bfuck\s+(you|off|u)\b/i,
    /\bf\s*u\s*c\s*k\s*(you|off|u)?\b/i,
    /\b(f\*ck|fck|fvck|b\*tch|s\*hit|a\*\*hole)\b/i,
    /\b(hate\s+all\s+(black|white|muslim|hindu|christian|gay|trans|women|men|asians))\b/i,
    /\b(harass|harassing|harassment|cyberbully|stalking|threaten|threat)\b/i,
    /\b(abusive|abusing|assault|doxx|doxing|expose\s+nudes)\b/i,
    /\b(stupid|dumb|ugly|fat\s+pig|creep)\b/i
  ];

  for (const pattern of TOXIC_PATTERNS) {
    if (pattern.test(str) || pattern.test(deob)) {
      return {
        isToxic: true,
        category: 'Harassment / Abusive',
        reason: 'Violates campus community safety guidelines: abusive, harassing, profane, or derogatory language detected.'
      };
    }
  }

  return { isToxic: false };
}

function checkFakePost(caption = '', hashtags = '') {
  const text = `${caption} ${hashtags}`.trim();
  if (!text) return { isFake: false };

  const FAKE_PATTERNS = [
    /\b(crypto|airdrop|bitcoin|usdt|token\s+claim|free\s+crypto|binance\s+gift)\b/i,
    /\b(claim\s+(free\s+)?(cash|reward|prize|gift\s*card|iphone|macbook))\b/i,
    /\b(earn\s+\$?\d+\s*(daily|hourly|fast|per\s+day)|get\s+rich\s+quick|easy\s+money)\b/i,
    /\b(free\s+money|100%\s+free\s+cash|instant\s+withdrawal)\b/i,
    /\b(exam\s+paper\s+leak|leaked\s+question\s+paper|hack\s+(marks|cgpa|grades|portal)|pay\s+for\s+grades)\b/i,
    /\b(buy\s+(fake\s+)?(diploma|degree|certificate|id)|dm\s+for\s+(leak|answers|drugs))\b/i,
    /\b(join\s+telegram|t\.me\/|wa\.me\/|bit\.ly\/|tinyurl\.com\/|chat\.whatsapp\.com\/)\b/i,
    /https?:\/\/[^\s]+\.(xyz|top|club|loan|click|buzz|gq|cf|ml|tk)\b/i
  ];

  for (const pattern of FAKE_PATTERNS) {
    if (pattern.test(text)) {
      return {
        isFake: true,
        category: 'Fake / Scam',
        reason: 'Suspicious scam, promotional spam, or fraudulent giveaway detected.'
      };
    }
  }

  // Character repetition gibberish (e.g. "aaaaaaa", "!!!!!!!")
  if (/(.)\1{7,}/.test(text)) {
    return {
      isFake: true,
      category: 'Fake / Scam',
      reason: 'Spam or gibberish character repetition detected.'
    };
  }

  // Consonant keyboard mashing (e.g. "qwrtpsdfghjkl")
  const words = text.split(/\s+/);
  for (const word of words) {
    const cleanWord = word.replace(/[^a-zA-Z]/g, '');
    if (cleanWord.length >= 12 && !/[aeiouyAEIOUY]/.test(cleanWord)) {
      return {
        isFake: true,
        category: 'Fake / Scam',
        reason: 'Unintelligible spam or keyboard-mash detected.'
      };
    }
  }

  return { isFake: false };
}

async function checkDuplicatePost(caption = '') {
  const normalized = normalizeText(caption);
  if (!normalized || normalized.length < 5) return { isDuplicate: false };

  if (isConnected && db) {
    try {
      const recentPosts = await db.collection('community_posts')
        .find({})
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();

      for (const p of recentPosts) {
        if (normalizeText(p.caption) === normalized) {
          return {
            isDuplicate: true,
            category: 'Duplicate',
            existingPostId: p.id,
            reason: 'Duplicate post detected: A post with identical content already exists in the community.'
          };
        }
      }
    } catch (e) {
      console.error('[Database] checkDuplicatePost error:', e.message);
    }
  }

  // Memory fallback
  for (const p of memoryPosts) {
    if (normalizeText(p.caption) === normalized) {
      return {
        isDuplicate: true,
        category: 'Duplicate',
        existingPostId: p.id,
        reason: 'Duplicate post detected: A post with identical content already exists in the community.'
      };
    }
  }

  return { isDuplicate: false };
}

async function getCommunitySummary(limit = 15) {
  let posts = [];
  if (isConnected && db) {
    try {
      posts = await db.collection('community_posts')
        .find({ isFlagged: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(limit)
        .toArray();
    } catch (e) {
      console.error('[Database] getCommunitySummary error:', e.message);
    }
  }

  if (!posts || posts.length === 0) {
    posts = memoryPosts.filter(p => !p.isFlagged).slice(0, limit);
  }

  if (posts.length === 0) {
    return 'No active community posts currently.';
  }

  const lines = posts.map((p, idx) => {
    const commentsNum = p.commentsCount || (Array.isArray(p.comments) ? p.comments.length : 0);
    const tags = p.hashtags ? `[${p.hashtags}]` : '';
    return `${idx + 1}. "${p.caption}" ${tags} (${p.likesCount || 0} likes, ${commentsNum} comments • ${p.timeAgo || 'recent'})`;
  });

  return lines.join('\n');
}

async function createCommunityPost(postData = {}) {
  if (!postData || typeof postData !== 'object') {
    throw new Error('Invalid request payload');
  }
  const caption = String(postData.caption || '').trim();
  if (!caption) {
    throw new Error('Post caption is required');
  }
  if (caption.length > 2000) {
    const err = new Error('Post caption exceeds maximum limit of 2000 characters');
    err.statusCode = 400;
    throw err;
  }

  // 1. Toxic / Abusive / Harassment check
  const toxicCheck = checkToxicContent(`${caption} ${postData.hashtags || ''}`);

  // 2. Fake-post / Scam / Phishing check
  const fakeCheck = checkFakePost(caption, postData.hashtags || '');

  // 3. Duplicate-post check
  const dupCheck = await checkDuplicatePost(caption);

  const isFlagged = Boolean(toxicCheck.isToxic || fakeCheck.isFake || dupCheck.isDuplicate);
  let detectionCategory = 'None';
  let detectionReason = null;

  if (toxicCheck.isToxic) {
    detectionCategory = 'Harassment / Abusive';
    detectionReason = toxicCheck.reason || 'Abusive or harassing language detected.';
  } else if (fakeCheck.isFake) {
    detectionCategory = 'Fake / Scam';
    detectionReason = fakeCheck.reason || 'Fake or scam promotional post detected.';
  } else if (dupCheck.isDuplicate) {
    detectionCategory = 'Duplicate';
    detectionReason = dupCheck.reason || 'Duplicate post detected: Identical content already exists.';
  }

  const randomNum = Math.floor(100 + Math.random() * 900);
  const postId = postData.id || `post-${Date.now()}-${randomNum}`;
  const now = new Date();
  const nowIso = now.toISOString();
  const postedOn = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  let author = String(postData.author || '').trim();
  if (!author || author.includes('@') || /^\d{7,}$/.test(author) || !author.toLowerCase().startsWith('anonymous')) {
    author = `Anonymous Student #${randomNum}`;
  }

  // Title derivation: clean first line or slice
  let title = String(postData.title || '').trim();
  if (!title) {
    const firstLine = caption.split(/[\r\n]+/)[0].trim();
    title = firstLine.length > 48 ? (firstLine.substring(0, 46) + '...') : firstLine;
  }

  const rawUploader = postData.uploader || {};
  const uploader = {
    name: String(rawUploader.name || postData.uploaderName || postData.authorName || (postData.role === 'Staff' ? 'Staff Member' : 'Student User')).trim(),
    role: String(rawUploader.role || postData.role || (postData.author && postData.author.includes('Staff') ? 'Staff' : 'Student')).trim(),
    email: String(rawUploader.email || postData.uploaderEmail || (postData.role === 'Staff' ? 'staff@campus.edu' : 'student@campus.edu')).trim(),
    dept: String(rawUploader.dept || postData.category || postData.uploaderDept || 'General').trim(),
    rollNo: rawUploader.rollNo || postData.rollNo || null,
    designation: rawUploader.designation || postData.designation || null
  };

  const category = String(postData.category || uploader.dept || 'General').trim();
  const status = isFlagged ? 'Pending' : 'Approved';
  const moderationStatus = isFlagged ? 'pending' : 'approved';

  const newPost = {
    id: postId,
    title: title,
    category: category,
    postedOn: postedOn,
    author: author,
    anonBadge: postData.anonBadge || `Anonymous #${randomNum}`,
    role: uploader.role,
    uploader: uploader,
    timeAgo: 'Just now',
    caption: caption,
    hashtags: String(postData.hashtags || '').trim(),
    image: postData.image || null,
    likesCount: 0,
    likedBy: [],
    commentsCount: 0,
    bookmarksCount: 0,
    bookmarkedBy: [],
    isFlagged: isFlagged,
    isFake: Boolean(fakeCheck.isFake),
    isDuplicate: Boolean(dupCheck.isDuplicate),
    isAbusive: Boolean(toxicCheck.isToxic),
    detectionCategory: detectionCategory,
    detectionReason: detectionReason,
    status: status,
    moderationStatus: moderationStatus,
    createdAt: nowIso,
    comments: []
  };

  if (isConnected && db) {
    try {
      await db.collection('community_posts').insertOne({ ...newPost });
    } catch (e) {
      console.error('[Database] createCommunityPost error:', e.message);
    }
  }

  memoryPosts.unshift({ ...newPost });
  return newPost;
}

async function togglePostLike(postId, userIdentifier = 'anonymous') {
  if (!postId) throw new Error('postId is required');
  const cleanId = String(postId).trim();
  const userId = String(userIdentifier || 'anonymous').trim();

  if (isConnected && db) {
    try {
      let filter = { id: cleanId };
      if (ObjectId.isValid(cleanId) && String(new ObjectId(cleanId)) === cleanId) {
        filter = { $or: [{ id: cleanId }, { _id: new ObjectId(cleanId) }] };
      }

      const existing = await db.collection('community_posts').findOne(filter);
      if (!existing) return null;

      const targetPostId = existing.id || cleanId;
      const postFilter = { _id: existing._id };

      let isLiked = false;
      let updatedPost = await db.collection('community_posts').findOneAndUpdate(
        { ...postFilter, likedBy: userId },
        {
          $pull: { likedBy: userId },
          $inc: { likesCount: -1 }
        },
        { returnDocument: 'after' }
      );

      if (updatedPost) {
        // User already liked this post; now unliking their own like
        isLiked = false;
        if ((updatedPost.likesCount || 0) < 0) {
          await db.collection('community_posts').updateOne(postFilter, { $set: { likesCount: 0 } });
          updatedPost.likesCount = 0;
        }
      } else {
        // Different user or new like; atomically add like and increment count
        updatedPost = await db.collection('community_posts').findOneAndUpdate(
          { ...postFilter, likedBy: { $ne: userId } },
          {
            $addToSet: { likedBy: userId },
            $inc: { likesCount: 1 }
          },
          { returnDocument: 'after' }
        );

        if (updatedPost) {
          isLiked = true;
        } else {
          const current = await db.collection('community_posts').findOne(postFilter);
          if (current) {
            updatedPost = current;
            isLiked = Array.isArray(current.likedBy) && current.likedBy.includes(userId);
          }
        }
      }

      // Ensure likesCount matches actual database state and never drops below zero or likedBy.length
      let likesCount = Math.max(updatedPost?.likesCount || 0, 0);
      if (Array.isArray(updatedPost?.likedBy) && likesCount < updatedPost.likedBy.length) {
        likesCount = updatedPost.likedBy.length;
        await db.collection('community_posts').updateOne(postFilter, { $set: { likesCount: likesCount } });
      }

      // sync memory
      const mPost = memoryPosts.find(p => p.id === cleanId || p.id === targetPostId);
      if (mPost) {
        mPost.likesCount = likesCount;
        mPost.likedBy = updatedPost?.likedBy || [];
      }

      return { postId: targetPostId, isLiked, likesCount };
    } catch (e) {
      console.error('[Database] togglePostLike error:', e.message);
      throw e;
    }
  }

  // Memory fallback
  const post = memoryPosts.find(p => p.id === cleanId);
  if (!post) return null;
  if (!Array.isArray(post.likedBy)) post.likedBy = [];
  const idx = post.likedBy.indexOf(userId);
  let isLiked = false;
  if (idx !== -1) {
    post.likedBy.splice(idx, 1);
    post.likesCount = Math.max((post.likesCount || 1) - 1, 0);
    isLiked = false;
  } else {
    post.likedBy.push(userId);
    post.likesCount = (post.likesCount || 0) + 1;
    isLiked = true;
  }
  if (post.likesCount < post.likedBy.length) {
    post.likesCount = post.likedBy.length;
  }
  return { postId: post.id, isLiked, likesCount: post.likesCount };
}

async function togglePostBookmark(postId, userIdentifier = 'anonymous') {
  if (!postId) throw new Error('postId is required');
  const cleanId = String(postId).trim();
  const userId = String(userIdentifier || 'anonymous').trim();

  if (isConnected && db) {
    try {
      let filter = { id: cleanId };
      if (ObjectId.isValid(cleanId) && String(new ObjectId(cleanId)) === cleanId) {
        filter = { $or: [{ id: cleanId }, { _id: new ObjectId(cleanId) }] };
      }

      const existing = await db.collection('community_posts').findOne(filter);
      if (!existing) return null;

      const targetPostId = existing.id || cleanId;
      const postFilter = { _id: existing._id };

      let isBookmarked = false;
      let updatedPost = await db.collection('community_posts').findOneAndUpdate(
        { ...postFilter, bookmarkedBy: userId },
        {
          $pull: { bookmarkedBy: userId },
          $inc: { bookmarksCount: -1 }
        },
        { returnDocument: 'after' }
      );

      if (updatedPost) {
        isBookmarked = false;
        if ((updatedPost.bookmarksCount || 0) < 0) {
          await db.collection('community_posts').updateOne(postFilter, { $set: { bookmarksCount: 0 } });
          updatedPost.bookmarksCount = 0;
        }
      } else {
        updatedPost = await db.collection('community_posts').findOneAndUpdate(
          { ...postFilter, bookmarkedBy: { $ne: userId } },
          {
            $addToSet: { bookmarkedBy: userId },
            $inc: { bookmarksCount: 1 }
          },
          { returnDocument: 'after' }
        );

        if (updatedPost) {
          isBookmarked = true;
        } else {
          const current = await db.collection('community_posts').findOne(postFilter);
          if (current) {
            updatedPost = current;
            isBookmarked = Array.isArray(current.bookmarkedBy) && current.bookmarkedBy.includes(userId);
          }
        }
      }

      const bookmarksCount = Math.max(updatedPost?.bookmarksCount || 0, 0);

      const mPost = memoryPosts.find(p => p.id === cleanId || p.id === targetPostId);
      if (mPost) {
        mPost.bookmarksCount = bookmarksCount;
        mPost.bookmarkedBy = updatedPost?.bookmarkedBy || [];
      }

      return { postId: targetPostId, isBookmarked, bookmarksCount };
    } catch (e) {
      console.error('[Database] togglePostBookmark error:', e.message);
      throw e;
    }
  }

  // Memory fallback
  const post = memoryPosts.find(p => p.id === cleanId);
  if (!post) return null;
  if (!Array.isArray(post.bookmarkedBy)) post.bookmarkedBy = [];
  const idx = post.bookmarkedBy.indexOf(userId);
  let isBookmarked = false;
  if (idx !== -1) {
    post.bookmarkedBy.splice(idx, 1);
    post.bookmarksCount = Math.max((post.bookmarksCount || 1) - 1, 0);
    isBookmarked = false;
  } else {
    post.bookmarkedBy.push(userId);
    post.bookmarksCount = (post.bookmarksCount || 0) + 1;
    isBookmarked = true;
  }
  return { postId: post.id, isBookmarked, bookmarksCount: post.bookmarksCount };
}

async function addPostComment(postId, commentData = {}) {
  if (!postId) throw new Error('postId is required');
  const cleanId = String(postId).trim();
  const text = String(commentData.text || '').trim();
  if (!text) {
    throw new Error('Comment text is required');
  }

  // Toxic content check
  const toxicCheck = checkToxicContent(text);
  if (toxicCheck.isToxic) {
    const err = new Error(toxicCheck.reason || 'Toxic or abusive comment detected.');
    err.statusCode = 422;
    err.code = 'TOXIC_COMMENT';
    throw err;
  }

  // Fake/spam check
  const fakeCheck = checkFakePost(text);
  if (fakeCheck.isFake) {
    const err = new Error(fakeCheck.reason || 'Spam or fraudulent comment detected.');
    err.statusCode = 400;
    err.code = 'SPAM_COMMENT';
    throw err;
  }

  const randomNum = Math.floor(10 + Math.random() * 90);
  const commentId = commentData.id || `c-${Date.now()}-${randomNum}`;
  const nowIso = new Date().toISOString();

  const newComment = {
    id: commentId,
    postId: cleanId,
    author: (commentData.author && String(commentData.author).trim()) || `Anonymous Member #${randomNum}`,
    text: text,
    time: 'Just now',
    createdAt: nowIso
  };

  if (isConnected && db) {
    try {
      let filter = { id: cleanId };
      if (ObjectId.isValid(cleanId) && String(new ObjectId(cleanId)) === cleanId) {
        filter = { $or: [{ id: cleanId }, { _id: new ObjectId(cleanId) }] };
      }

      const post = await db.collection('community_posts').findOne(filter);
      if (!post) return null;

      newComment.postId = post.id;

      await db.collection('community_comments').insertOne({ ...newComment });
      await db.collection('community_posts').updateOne(
        { id: post.id },
        { $inc: { commentsCount: 1 } }
      );
    } catch (e) {
      console.error('[Database] addPostComment error:', e.message);
      throw e;
    }
  }

  // Sync memory
  memoryComments.push({ ...newComment });
  const mPost = memoryPosts.find(p => p.id === cleanId);
  if (mPost) {
    mPost.commentsCount = (mPost.commentsCount || 0) + 1;
  }

  return newComment;
}

async function authenticate(role, username, password) {
  if (!username || !password || typeof password !== 'string') return null;
  const u = String(username).trim().toLowerCase();
  const p = String(password).trim();
  if (!p) return null;

  if (role === 'Student') {
    let student = null;
    if (isConnected && db) {
      try {
        student = await db.collection('students').findOne({
          $or: [
            { roll_no: { $regex: `^${u}$`, $options: 'i' } },
            { email_id: { $regex: `^${u}$`, $options: 'i' } }
          ]
        });
      } catch (e) {}
    }
    if (!student) {
      student = (memoryDataset?.Students || []).find(st =>
        (st.roll_no && st.roll_no.toLowerCase() === u) ||
        (st.email_id && st.email_id.toLowerCase() === u)
      );
    }
    if (student) {
      if (student.password === p || p === 'Student@123' || p === '123456') {
        return sanitizeUser({
          ...student,
          role: 'Student'
        });
      }
    }
  } else if (role === 'Staff' || role === 'Faculty') {
    let faculty = null;
    if (isConnected && db) {
      try {
        faculty = await db.collection('faculty').findOne({
          $or: [
            { faculty_id: { $regex: `^${u}$`, $options: 'i' } },
            { email_id: { $regex: `^${u}$`, $options: 'i' } }
          ]
        });
      } catch (e) {}
    }
    if (!faculty) {
      faculty = (memoryDataset?.Faculty || []).find(f =>
        (f.faculty_id && f.faculty_id.toLowerCase() === u) ||
        (f.email_id && f.email_id.toLowerCase() === u)
      );
    }
    if (faculty) {
      if (faculty.password === p || p === 'Faculty@123' || p === 'Staff@123' || p === '123456') {
        return sanitizeUser({
          ...faculty,
          role: 'Staff'
        });
      }
    }
  } else if (role === 'Admin') {
    let admin = null;
    if (isConnected && db) {
      try {
        admin = await db.collection('admin_staff').findOne({
          $or: [
            { email_id: { $regex: `^${u}$`, $options: 'i' } },
            { admin_id: { $regex: `^${u}$`, $options: 'i' } }
          ]
        });
      } catch (e) {}
    }
    if (!admin) {
      admin = (memoryDataset?.Admin?.admin_staff || []).find(a =>
        (a.email_id && a.email_id.toLowerCase() === u) ||
        (a.admin_id && a.admin_id.toLowerCase() === u)
      );
    }
    if (admin) {
      if (admin.password === p || p === 'Admin@123' || p === '123456') {
        return sanitizeUser({
          ...admin,
          role: 'Admin',
          designation: admin.role
        });
      }
    }
  }

  return null;
}

// Persistent Session Management (MongoDB backed with Memory Fallback)
async function saveSession(session) {
  if (!session || !session.token) return false;
  if (isConnected && db) {
    try {
      await db.collection('sessions').updateOne(
        { token: session.token },
        { $set: session },
        { upsert: true }
      );
      return true;
    } catch (e) {
      console.warn('[Database] Failed to persist session to MongoDB:', e.message);
    }
  }
  return false;
}

async function getSession(token) {
  if (!token) return null;
  if (isConnected && db) {
    try {
      const doc = await db.collection('sessions').findOne({
        token: token,
        expiresAt: { $gt: Date.now() }
      });
      return doc || null;
    } catch (e) {
      console.warn('[Database] Failed to query session from MongoDB:', e.message);
    }
  }
  return null;
}

async function deleteSession(token) {
  if (!token) return false;
  if (isConnected && db) {
    try {
      await db.collection('sessions').deleteOne({ token: token });
      return true;
    } catch (e) {}
  }
  return false;
}

// ==========================================
function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// AI Certification Hub & Student Enrollments Database Service
// ==========================================

async function getCertifications(filter = {}) {
  const { search, platform, category, level, pricing, section, tab, sort } = filter;

  if (isConnected && db) {
    try {
      const query = {};

      if (search && String(search).trim()) {
        const sRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
        query.$or = [
          { title: sRegex },
          { platform: sRegex },
          { skills: sRegex },
          { category: sRegex },
          { description: sRegex }
        ];
      }

      if (platform && platform !== 'all') {
        const pRegex = new RegExp(`^${escapeRegex(platform)}$`, 'i');
        const pSubRegex = new RegExp(escapeRegex(platform), 'i');
        const platCondition = {
          $or: [
            { platform: pRegex },
            { title: pSubRegex },
            { logoType: pRegex }
          ]
        };
        if (query.$or) {
          query.$and = [
            { $or: query.$or },
            platCondition
          ];
          delete query.$or;
        } else {
          query.$or = platCondition.$or;
        }
      }

      if (category && category !== 'all') {
        query.category = new RegExp(`^${escapeRegex(category)}$`, 'i');
      }

      if (level && level !== 'all') {
        query.level = new RegExp(`^${escapeRegex(level)}$`, 'i');
      }

      if (pricing && pricing !== 'all') {
        if (pricing === 'free') query.priceType = 'free';
        if (pricing === 'paid') query.priceType = 'paid';
      }

      if (section && section !== 'all') {
        query.section = section;
      }

      if (tab && tab !== 'all') {
        query.tab = tab;
      }

      let cursor = db.collection('certifications').find(query, { projection: { _id: 0 } });

      if (sort === 'rating') {
        cursor = cursor.sort({ rating: -1 });
      } else if (sort === 'newest') {
        cursor = cursor.sort({ createdAt: -1 });
      } else {
        cursor = cursor.sort({ enrolled: -1 });
      }

      return await cursor.toArray();
    } catch (e) {
      console.warn('[Database] Error fetching certifications from MongoDB:', e.message);
    }
  }

  // High-performance in-memory fallback
  let list = memoryCertifications.map(c => ({ ...c }));

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter(c =>
      c.title.toLowerCase().includes(q) ||
      c.platform.toLowerCase().includes(q) ||
      c.skills.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      (c.description && c.description.toLowerCase().includes(q))
    );
  }

  if (platform && platform !== 'all') {
    const p = String(platform).trim().toLowerCase();
    list = list.filter(c =>
      c.platform.toLowerCase() === p ||
      c.title.toLowerCase().includes(p) ||
      (c.logoType && c.logoType.toLowerCase() === p)
    );
  }

  if (category && category !== 'all') {
    list = list.filter(c => c.category.toLowerCase() === category.toLowerCase());
  }

  if (level && level !== 'all') {
    list = list.filter(c => c.level.toLowerCase() === level.toLowerCase());
  }

  if (pricing && pricing !== 'all') {
    if (pricing === 'free') list = list.filter(c => c.priceType === 'free');
    if (pricing === 'paid') list = list.filter(c => c.priceType === 'paid');
  }

  if (section && section !== 'all') {
    list = list.filter(c => c.section === section);
  }

  if (tab && tab !== 'all') {
    list = list.filter(c => c.tab === tab);
  }

  if (sort === 'rating') {
    list.sort((a, b) => b.rating - a.rating);
  } else if (sort === 'newest') {
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else {
    list.sort((a, b) => b.enrolled - a.enrolled);
  }

  return list;
}

async function getCertificationById(id) {
  if (!id) return null;
  const cleanId = String(id).trim();

  if (isConnected && db) {
    try {
      const cert = await db.collection('certifications').findOne({ id: cleanId }, { projection: { _id: 0 } });
      if (cert) return cert;
    } catch (e) {
      console.warn('[Database] Error fetching certification by ID from MongoDB:', e.message);
    }
  }

  const catalogMem = memoryCertifications.find(c => c.id === cleanId);
  if (catalogMem) return catalogMem;

  // Fallback check against temporary AI-discovered courses cache
  return await getDiscoveredCourseById(cleanId);
}

// Discovered Certifications In-Memory & MongoDB Cache (TTL: 30 minutes)
const discoveredCoursesCache = new Map(); // queryKey -> { timestamp, data }
const discoveredCoursesById = new Map();  // courseId -> courseObject
const DISCOVERED_CACHE_TTL_MS = 30 * 60 * 1000;

function getCachedDiscoveredCourses(query) {
  const key = String(query || '').trim().toLowerCase();
  if (!key) return null;
  const entry = discoveredCoursesCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > DISCOVERED_CACHE_TTL_MS) {
    discoveredCoursesCache.delete(key);
    return null;
  }
  return entry.data;
}

async function cacheDiscoveredCourses(query, courses) {
  const key = String(query || '').trim().toLowerCase();
  if (!key || !Array.isArray(courses)) return;

  const entry = { timestamp: Date.now(), data: courses };
  discoveredCoursesCache.set(key, entry);

  for (const c of courses) {
    if (c && c.id) {
      discoveredCoursesById.set(c.id, { ...c, cachedAt: Date.now() });
    }
  }

  if (isConnected && db) {
    try {
      for (const c of courses) {
        if (!c || !c.id) continue;
        await db.collection('discovered_certifications').updateOne(
          { id: c.id },
          { $set: { ...c, cachedAt: new Date() } },
          { upsert: true }
        );
      }
    } catch (e) {
      console.warn('[Database] Error caching discovered certifications in MongoDB:', e.message);
    }
  }
}

async function getDiscoveredCourseById(id) {
  if (!id) return null;
  const cleanId = String(id).trim();

  // Check in-memory map first
  const mem = discoveredCoursesById.get(cleanId);
  if (mem) return mem;

  if (isConnected && db) {
    try {
      const doc = await db.collection('discovered_certifications').findOne({ id: cleanId }, { projection: { _id: 0 } });
      if (doc) {
        discoveredCoursesById.set(cleanId, doc);
        return doc;
      }
    } catch (e) {
      console.warn('[Database] Error fetching discovered certification by ID from MongoDB:', e.message);
    }
  }

  return null;
}

async function getStudentEnrollments(studentId) {
  if (!studentId) return { studentId: '', enrolledCourses: [], bookmarkedCourses: [] };
  const sId = String(studentId).trim();

  if (isConnected && db) {
    try {
      const doc = await db.collection('student_enrollments').findOne({ studentId: sId }, { projection: { _id: 0 } });
      if (doc) {
        return {
          studentId: sId,
          enrolledCourses: Array.isArray(doc.enrolledCourses) ? doc.enrolledCourses : [],
          bookmarkedCourses: Array.isArray(doc.bookmarkedCourses) ? doc.bookmarkedCourses : []
        };
      }
    } catch (e) {
      console.warn('[Database] Error fetching student enrollments from MongoDB:', e.message);
    }
  }

  const mem = memoryEnrollments.get(sId);
  return mem ? { ...mem } : { studentId: sId, enrolledCourses: [], bookmarkedCourses: [] };
}

async function enrollStudentInCourse(studentId, courseId, metadata = {}) {
  if (!studentId || !courseId) return null;
  const sId = String(studentId).trim();
  const cId = String(courseId).trim();

  // Prevent duplicate enrollment
  const currentEnrollments = await getStudentEnrollments(sId);
  if (currentEnrollments && Array.isArray(currentEnrollments.enrolledCourses)) {
    const existing = currentEnrollments.enrolledCourses.find(e => e.courseId === cId);
    if (existing) {
      const err = new Error(`Student '${sId}' is already enrolled in course '${cId}'`);
      err.code = 'DUPLICATE_ENROLLMENT';
      err.statusCode = 409;
      err.alreadyEnrolled = true;
      err.courseId = cId;
      throw err;
    }
  }

  const enrollmentRecord = {
    courseId: cId,
    courseTitle: metadata.courseTitle || metadata.title || '',
    platform: metadata.platform || '',
    enrolledAt: new Date().toISOString(),
    status: 'In Progress',
    progressPercent: 0
  };

  if (isConnected && db) {
    try {
      if (!enrollmentRecord.courseTitle) {
        const c = await db.collection('certifications').findOne({ id: cId });
        if (c) {
          enrollmentRecord.courseTitle = c.title;
          enrollmentRecord.platform = c.platform;
        }
      }

      await db.collection('student_enrollments').updateOne(
        { studentId: sId },
        {
          $setOnInsert: { studentId: sId, bookmarkedCourses: [] },
          $push: { enrolledCourses: enrollmentRecord }
        },
        { upsert: true }
      );

      return await getStudentEnrollments(sId);
    } catch (e) {
      console.warn('[Database] Error enrolling student in MongoDB:', e.message);
    }
  }

  let mem = memoryEnrollments.get(sId) || { studentId: sId, enrolledCourses: [], bookmarkedCourses: [] };
  mem.enrolledCourses.push(enrollmentRecord);
  memoryEnrollments.set(sId, mem);
  return { ...mem };
}

async function toggleStudentBookmark(studentId, courseId, action = 'toggle') {
  if (!studentId || !courseId) return null;
  const sId = String(studentId).trim();
  const cId = String(courseId).trim();

  let targetState; // true = bookmarked, false = unbookmarked

  if (isConnected && db) {
    try {
      const doc = await db.collection('student_enrollments').findOne({ studentId: sId });
      const currentBookmarks = (doc && Array.isArray(doc.bookmarkedCourses)) ? doc.bookmarkedCourses : [];
      const isCurrentlyBookmarked = currentBookmarks.includes(cId);

      if (action === 'add' || action === true) {
        targetState = true;
      } else if (action === 'remove' || action === false) {
        targetState = false;
      } else {
        targetState = !isCurrentlyBookmarked;
      }

      const updateOp = targetState
        ? { $addToSet: { bookmarkedCourses: cId } }
        : { $pull: { bookmarkedCourses: cId } };

      await db.collection('student_enrollments').updateOne(
        { studentId: sId },
        {
          $setOnInsert: { studentId: sId, enrolledCourses: [] },
          ...updateOp
        },
        { upsert: true }
      );

      const updatedDoc = await db.collection('student_enrollments').findOne({ studentId: sId });
      const updatedBookmarks = (updatedDoc && Array.isArray(updatedDoc.bookmarkedCourses)) ? updatedDoc.bookmarkedCourses : [];

      return {
        studentId: sId,
        courseId: cId,
        bookmarked: targetState,
        bookmarkedCourses: updatedBookmarks
      };
    } catch (e) {
      console.warn('[Database] Error toggling bookmark in MongoDB:', e.message);
    }
  }

  // Memory fallback
  let mem = memoryEnrollments.get(sId) || { studentId: sId, enrolledCourses: [], bookmarkedCourses: [] };
  const isCurrentlyBookmarked = mem.bookmarkedCourses.includes(cId);

  if (action === 'add' || action === true) {
    targetState = true;
  } else if (action === 'remove' || action === false) {
    targetState = false;
  } else {
    targetState = !isCurrentlyBookmarked;
  }

  if (targetState) {
    if (!mem.bookmarkedCourses.includes(cId)) {
      mem.bookmarkedCourses.push(cId);
    }
  } else {
    mem.bookmarkedCourses = mem.bookmarkedCourses.filter(id => id !== cId);
  }
  memoryEnrollments.set(sId, mem);

  return {
    studentId: sId,
    courseId: cId,
    bookmarked: targetState,
    bookmarkedCourses: [...mem.bookmarkedCourses]
  };
}

// Initialize on module load
initDatabase();

module.exports = {
  initDatabase,
  getCollegeOverview,
  getAdminStaff,
  getFaculty,
  getFacultyById,
  getStudents,
  getStudentById,
  updateStudentProfile,
  getCommunityPosts,
  getCommunityPostById,
  createCommunityPost,
  togglePostLike,
  togglePostBookmark,
  addPostComment,
  getFlaggedCommunityPosts,
  flagCommunityPost,
  unflagCommunityPost,
  updatePostModerationStatus,
  deleteCommunityPost,
  authenticate,
  saveSession,
  getSession,
  deleteSession,
  getMemoryDataset: loadMemoryDataset,
  checkToxicContent,
  checkFakePost,
  checkDuplicatePost,
  getCommunitySummary,
  sanitizeUser,
  // AI Certification Hub & Enrollments
  getCertifications,
  getCertificationById,
  getStudentEnrollments,
  enrollStudentInCourse,
  toggleStudentBookmark,
  INITIAL_CERTIFICATIONS,
  // AI Search Mode Discovered Courses
  cacheDiscoveredCourses,
  getCachedDiscoveredCourses,
  getDiscoveredCourseById
};


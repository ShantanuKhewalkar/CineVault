## 📌 About The Project

**CineVault** is a full-stack entertainment discovery and tracking platform designed to make finding and managing movies and web series easier.

Explore trending content, discover where your favourite titles are streaming, maintain your personal wishlist, track ongoing series, and organize your entire entertainment journey in one place. Whether you are looking for something new to watch or trying to remember which episode you stopped at, CineVault has you covered.

---

## ✨ Features

### 🎥 Movie & TV Show Discovery
- Explore trending movies and web series.
- Discover popular and top-rated content.
- Browse movies by genre, language, and release year.
- View detailed movie and series information.

### 📺 OTT Platform Availability
- Discover where a movie or series is streaming.
- Check availability across Netflix, Prime Video, JioHotstar, SonyLIV, ZEE5, and other platforms.
- Filter content according to preferred OTT platforms.
- Explore subscription, rental, and purchase availability.
- Region-based streaming information (powered by TMDB Watch Providers API).

### ❤️ Personal Watchlist & Wishlist
- Add movies and series to your personal wishlist.
- Manage your watchlist in one place.
- Organize content by watching status.
- Add personal ratings and reviews.
- Create custom movie and series collections.

### ▶️ Watching Progress
- Track currently watching movies and series.
- Track seasons and individual episodes.
- Update viewing progress.
- Mark content as completed, watched, on hold, or dropped.
- Continue watching right from where you stopped.

### 🎯 Personalized Recommendations
- Discover movies based on your interests.
- Get recommendations based on previously watched content.
- Explore similar movies and web series.
- Find hidden gems and highly rated titles.

### 📊 Entertainment Statistics
- Track total movies watched.
- Track completed web series.
- View total watch time.
- Analyze favourite genres.
- Monitor personal ratings and viewing activity.

### 🔍 Advanced Search
- Search movies, series, actors, and directors.
- Filter by genre, rating, language, and year.
- Sort by popularity and release date.
- Discover content available on selected OTT platforms.

### 👤 User Management
- Secure user authentication.
- Personalized user profiles.
- Individual watchlists and viewing history.
- Custom entertainment preferences.

---

## 🖥️ Screenshots

> Make sure to place your screenshot files inside the `docs/screenshots/` folder with the filenames below (or update the paths accordingly).

| Landing Page | Dashboard |
| :---: | :---: |
| ![Landing Page](docs/screenshots/r1-landing.png) | ![Dashboard](docs/screenshots/r2-dashboard.png) |

| Title Details & OTT Availability | Viewing Statistics |
| :---: | :---: |
| ![Title Details](docs/screenshots/r2-detail.png) | ![Statistics Dashboard](docs/screenshots/r2-stats.png) |

<div align="center">

### Mobile View
<img src="docs/screenshots/r1-mobile.png" alt="Mobile Dashboard" width="280" />

</div>

---

## 🛠️ Tech Stack

### Frontend
- **React.js**
- **TypeScript**
- **Vite**
- **Tailwind CSS**
- **Framer Motion**
- **React Router**
- **TanStack Query**
- **Lucide React**

### Backend
- **Node.js**
- **Express.js**
- **MongoDB**
- **Mongoose**
- **JWT Authentication**

### APIs & Services
- **TMDB API** – Movie and TV show information.
- **TMDB Watch Providers API** – Regional OTT availability.
- **Cloudinary** – Image management.
- **Recharts** – Data visualization.

### Development Tools
- Git & GitHub
- VS Code
- Postman
- MongoDB Atlas
- npm

---

## 📁 Project Structure

```text
CineVault/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── context/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── .env
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── server.js
│   ├── package.json
│   └── .env
│
├── docs/
│   └── screenshots/
│       ├── r1-landing.png
│       ├── r2-dashboard.png
│       ├── r2-detail.png
│       ├── r2-stats.png
│       └── r1-mobile.png
│
├── .gitignore
└── README.md
⚙️ Getting Started
Follow these instructions to run CineVault locally.

Prerequisites
Make sure you have installed:

Node.js

npm

MongoDB Atlas

TMDB API Account

Git

1. Clone the Repository
Bash
git clone [https://github.com/ShantanuKhewalkar/CineVault.git](https://github.com/ShantanuKhewalkar/CineVault.git)
2. Navigate to the Project
Bash
cd CineVault
3. Install Frontend Dependencies
Bash
cd client
npm install
4. Install Backend Dependencies
Open another terminal from the project root:

Bash
cd server
npm install
5. Configure Environment Variables
Create a .env file inside the server directory:

Code snippet
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_secret_key
TMDB_API_KEY=your_tmdb_api_key
CLIENT_URL=http://localhost:5173
Create a .env file inside the client directory:

Code snippet
VITE_API_URL=http://localhost:5000/api
Important: Never upload your .env files or expose private API keys and credentials publicly.

6. Start the Backend
Bash
cd server
npm run dev
7. Start the Frontend
Open another terminal:

Bash
cd client
npm run dev
Open your browser and visit:

Plaintext
http://localhost:5173
Note: Ensure that the required npm scripts are configured in the respective package.json files.

🔑 API Integration
CineVault uses The Movie Database (TMDB) API to retrieve movie and television information.

Get your API credentials:

TMDB Official Website

TMDB API Documentation

TMDB API Settings

Streaming availability is retrieved through TMDB Watch Providers and depends on region and provider data.

🔐 Security
Secure authentication and authorization.

Password hashing.

Protected backend routes.

Environment-based configuration.

User-specific data access.

API input validation.

Secure handling of application credentials.

🚀 Future Enhancements
AI-powered movie and series recommendations.

Mood-based movie discovery.

Monthly and yearly entertainment reports.

OTT availability notifications.

Social watchlists and shared collections.

Multiple user profiles.

Advanced viewing analytics.

Personalized entertainment insights.

🤝 Contributing
Contributions, ideas, and suggestions are always welcome!

Fork the repository.

Create a new feature branch:

Bash
git checkout -b feature/YourFeature
Commit your changes:

Bash
git commit -m "Add YourFeature"
Push your branch:

Bash
git push origin feature/YourFeature
Open a Pull Request.

📄 License
This project is licensed under the MIT License. See the LICENSE file for more information.

👨‍💻 Author
Shantanu Khewalkar

GitHub: @ShantanuKhewalkar<img width="1440" height="900" alt="r1-landing" src="https://github.com/user-attachments/assets/48dda09c-5ec7-4884-a76a-f605d7513ee7" />

AI-Based Indian Sign Language Recognition and Communication System

1. Project Overview

The AI-Based Indian Sign Language Recognition and Communication System is designed to reduce communication barriers between people who use Indian Sign Language (ISL) and people who may not understand it.

The system uses computer vision and machine learning to recognize hand gestures and convert them into readable text. It also provides a reverse communication feature that displays available sign-language images and videos for entered text.

2. Objectives

Recognize Indian Sign Language hand gestures.

Convert recognized gestures into text.

Provide a text-to-sign resource feature.

Offer an ISL dictionary and learning centre.

Support emergency-related communication.

Provide an accessible and user-friendly interface.

3. Key Features

Live Sign Recognition: Recognizes supported hand gestures using a webcam.

Alphabet Recognition: Supports ISL alphabet recognition from A to Z.

Dynamic Gesture Recognition: Recognizes configured dynamic emergency-related gestures.

Text-to-Sign: Displays available sign-language resources corresponding to entered words.

ISL Dictionary: Provides alphabet, number, vocabulary and emergency sign resources.

Learning Centre: Helps users learn ISL alphabets and gestures.

Communication Module: Provides useful communication resources.

Recognition History: Maintains a record of recognition results.

Model Performance: Provides model evaluation information.

4. Technologies Used

Component

Technology

Frontend

React.js, Vite

Backend

Python, FastAPI

Server

Uvicorn

Computer Vision

OpenCV

Hand Tracking

MediaPipe

Machine Learning

TensorFlow, Keras

Data Processing

NumPy, Scikit-learn

Model Preprocessing

Joblib

Data Storage

JSON files and media resources

Styling

CSS

5. System Architecture

The system follows a frontend-backend architecture.

The user interacts with the React frontend.

For live recognition, the webcam captures hand gestures.

OpenCV handles image processing.

MediaPipe extracts hand landmarks.

The trained machine learning models process the extracted features.

The predicted gesture is mapped to its corresponding text label.

The backend provides the result to the frontend.

For text-to-sign functionality, the system searches its available vocabulary and displays the corresponding sign resources.

6. Project Structure

ISL-MINI/
│
├── backend/
│   ├── communication.py
│   ├── config.py
│   ├── gesture_library.py
│   ├── hand_tracker.py
│   ├── main.py
│   ├── metadata.py
│   └── predictor.py
│
├── data/
│   ├── library/
│   ├── metadata/
│   ├── processed/
│   └── signs/
│
├── docs/
│
├── frontend/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
│
├── models/
│   ├── static_isl_model.keras
│   ├── dynamic_isl_model.keras
│   ├── static_labels.json
│   ├── dynamic_labels.json
│   └── model_metrics.json
│
├── scripts/
├── tests/
├── requirements.txt
├── start.bat
└── INTEGRATION_REPORT.md

7. Installation and Setup

Prerequisites

Python 3.10

Node.js and npm

Git

Webcam for live recognition

Step 1: Clone the repository

git clone https://github.com/Likitha514/ISL-MINI.git
cd ISL-MINI

Step 2: Create a Python virtual environment

python -m venv .venv

Activate it on Windows:

.venv\Scripts\activate

Step 3: Install backend dependencies

pip install -r requirements.txt

Step 4: Install frontend dependencies

cd frontend
npm install

Step 5: Start the application

Return to the project root directory and run:

cd ..
.\start.bat

Open the application in your browser at:

http://127.0.0.1:8000

8. Applications

Educational institutions

ISL learning and practice

Everyday communication assistance

Emergency communication support

Accessibility applications

9. Current Limitations

Recognition is limited to the gesture classes supported by the trained models.

Recognition performance may vary with lighting, camera quality and hand positioning.

Text-to-sign displays available vocabulary resources rather than generating complete grammatical ISL sentences.

The system does not currently provide unrestricted continuous sign-language translation.

10. Future Enhancements

Expand the ISL gesture vocabulary.

Improve recognition across different users and environments.

Explore advanced deep learning models.

Develop sentence-level ISL translation.

Extend multilingual communication capabilities.

Conduct broader real-world user testing.

11. Contributors

Developed as an academic project focused on Indian Sign Language recognition and communication.

12. License

This project is intended for educational and academic purposes. Refer to the individual resource attributions in the repository before reusing third-party images, videos or datasets.

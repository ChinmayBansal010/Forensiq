// ForensiQ Platform Knowledge Base
export const FORENSIQ_KNOWLEDGE = {
  platform: {
    name: "ForensiQ",
    tagline: "Neural-powered spatial analysis for law enforcement",
    description: "Transform crime scenes into forensiq-grade digital reconstructions with millimeter precision",
    purpose: "Forensic-grade 3D reconstruction platform for law enforcement and forensic investigations",
  },

  features: {
    reconstruction: {
      name: "3D Scene Reconstruction",
      description: "Upload videos and convert them into accurate 3D spatial models using COLMAP-based structure-from-motion",
      technologies: ["COLMAP", "Structure-from-Motion", "Bundle Adjustment", "Dense Reconstruction"],
      details: "Our reconstruction pipeline processes videos frame-by-frame to extract camera poses and build detailed 3D point clouds",
      useCases: ["Crime scene documentation", "Accident reconstruction", "Evidence visualization"]
    },
    objectDetection: {
      name: "Object Detection & Tracking",
      description: "Automatic detection and tracking of objects throughout the video using YOLOv8",
      technologies: ["YOLOv8", "Deep Learning", "Computer Vision"],
      details: "Detects people, vehicles, weapons, and other objects with confidence scores and frame-by-frame tracking",
      useCases: ["Suspect tracking", "Evidence location", "Movement analysis"]
    },
    trajectories: {
      name: "Object Trajectories",
      description: "3D path visualization showing how objects move through space over time",
      details: "Red paths show object movement with detailed position data, uncertainty measurements, and frame ranges",
      visualization: "Interactive 3D paths with selectable points showing XYZ coordinates and confidence",
      useCases: ["Movement pattern analysis", "Timeline reconstruction", "Spatial relationships"]
    },
    timeline: {
      name: "Timeline Events",
      description: "Automatic detection of key events like object entry, exit, and significant movements",
      types: ["Enter events", "Exit events", "Movement events"],
      details: "Color-coded markers on timeline showing when objects appear, disappear, or move significantly"
    },
    cameraPoses: {
      name: "Camera Pose Visualization",
      description: "Shows the exact position and orientation of the camera at each frame",
      details: "Camera frustums displayed in 3D space showing field of view and recording path",
      useCases: ["Understanding perspective", "Scene coverage analysis", "Blind spot identification"]
    },
    viewer: {
      name: "3D Interactive Viewer",
      description: "Immersive 3D environment to explore reconstructed scenes",
      controls: {
        rotate: "Left click + drag",
        pan: "Right click + drag",
        zoom: "Scroll wheel"
      },
      features: ["Point clouds", "Dense reconstruction", "Trajectory paths", "Camera frustums", "Timeline playback"]
    }
  },

  workflow: {
    step1: {
      title: "Upload Video",
      action: "Go to Dashboard and click upload button",
      requirements: "Video file (MP4, AVI, MOV)",
      tips: ["Shorter videos (1-2 minutes) process faster", "Good lighting improves quality", "Stable camera movement works best"]
    },
    step2: {
      title: "Processing Pipeline",
      duration: "2-10 minutes depending on video length",
      stages: [
        "Upload - Video uploaded to server",
        "Feature Extraction - Detecting key points in frames",
        "Feature Matching - Matching points across frames", 
        "3D Reconstruction - Building sparse point cloud",
        "Dense Reconstruction - Creating detailed dense points",
        "Object Detection - Identifying objects with YOLOv8",
        "Trajectory Tracking - Following objects through frames"
      ],
      monitoring: "Real-time progress bar and stage indicators"
    },
    step3: {
      title: "View Results",
      location: "Automatic redirect to 3D Viewer after processing",
      features: ["Rotate and explore 3D scene", "Click trajectories for details", "Use timeline to scrub through frames", "View timeline events"]
    }
  },

  interface: {
    navbar: {
      location: "Top of every page",
      features: ["Logo navigation to home", "Features/About/Contact sections", "Login/Signup buttons", "Dashboard access (when logged in)"],
      functionality: "Clicking logo/FORENSIQ returns to home page from any location"
    },
    dashboard: {
      purpose: "Main control center for managing reconstructions",
      features: ["Upload new videos", "View all projects", "Track processing status", "Access completed reconstructions"],
      actions: ["Create new job", "View results", "Monitor progress", "Delete projects"]
    },
    processingView: {
      purpose: "Monitor reconstruction progress in real-time",
      display: ["Progress percentage", "Current stage", "Stage timeline", "Activity logs"],
      stages: ["Upload", "Feature Extraction", "Feature Matching", "Reconstruction", "Dense Reconstruction", "Object Detection", "Tracking"]
    },
    viewer: {
      purpose: "Explore 3D reconstructed scenes",
      layout: ["3D scene (center)", "Info panel (left)", "Event list (right)", "Timeline slider (bottom)", "Top controls"],
      interactions: ["Rotate scene", "Select trajectories", "Scrub timeline", "Toggle panels", "Play/pause animation"]
    },
    infoPanel: {
      shows: ["Trajectory ID", "Object class", "Confidence score", "Frame range", "Current XYZ position", "Uncertainty", "Trajectory stats"],
      visibility: "Appears when trajectory selected, can be toggled"
    },
    timelineSlider: {
      controls: ["Play/Pause", "Skip to start", "Skip to end", "Scrub to frame"],
      display: ["Current frame", "Total frames", "Time elapsed", "Event markers"],
      events: "Color-coded markers (green=enter, red=exit, indigo=move)"
    },
    eventList: {
      purpose: "List all detected timeline events",
      display: ["Event type", "Frame number", "Trajectory ID", "Object class"],
      interaction: "Click event to jump to that frame and select trajectory"
    }
  },

  technology: {
    reconstruction: "COLMAP - State-of-the-art structure-from-motion",
    detection: "YOLOv8 - Latest object detection model",
    frontend: "React + Three.js + TypeScript",
    backend: "Python + FastAPI",
    storage: "Firebase",
    rendering: "WebGL with Three.js"
  },

  support: {
    documentation: "Available in the platform",
    contact: "Use contact form on home page",
    issues: "Report through support section",
    chatbot: "AI assistant available on all pages"
  },

  tips: {
    video: [
      "Use videos with good lighting and clear visibility",
      "Stable camera movement produces better results",
      "Shorter videos (1-2 min) are great for testing",
      "Avoid extreme camera motion or blur"
    ],
    viewer: [
      "Use left-click drag to rotate the scene",
      "Right-click drag to pan around",
      "Scroll to zoom in and out",
      "Click trajectories to see detailed info",
      "Use timeline to replay movements"
    ],
    analysis: [
      "Compare object positions across frames",
      "Use uncertainty values to assess data quality",
      "Check event list for key moments",
      "Examine camera poses to understand perspective"
    ]
  },

  faq: {
    "How long does processing take?": "Typically 2-10 minutes depending on video length. You'll see real-time progress.",
    "What video formats are supported?": "MP4, AVI, MOV and most common video formats.",
    "Can I download the 3D model?": "Currently viewing is supported in the web interface. Export features coming soon.",
    "What objects can be detected?": "People, vehicles, common objects. Using YOLOv8 trained on COCO dataset.",
    "How accurate is the reconstruction?": "Millimeter-level precision for well-recorded scenes with good feature coverage.",
    "Can I edit or delete projects?": "Yes, from your Dashboard you can manage all your projects.",
    "Is there a limit to video length?": "We recommend videos under 5 minutes for optimal processing time.",
    "Can multiple people view the same reconstruction?": "Currently projects are private to your account.",
  }
};

// Context-aware response generator
export const generateContextualResponse = (userQuery: string, conversationHistory: string[] = []): string => {
  const query = userQuery.toLowerCase();
  
  // Greeting detection
  if (query.match(/^(hi|hello|hey|greetings|howdy|sup|yo|good morning|good afternoon|good evening)(\s|!|\?|\.)*$/i)) {
    return "Hello! 👋 I'm your ForensiQ AI Assistant! I'm here to help you with everything about our forensic 3D reconstruction platform. Whether you need help uploading videos, understanding features, or navigating the viewer, just ask! What would you like to know?";
  }

  // Small talk / How are you
  if (query.match(/(how are you|how's it going|what's up|how do you do)/i)) {
    return "I'm doing great, thanks for asking! 😊 I'm excited to help you with ForensiQ! Are you working on a new reconstruction, or would you like to learn more about our features?";
  }

  // Thanks
  if (query.match(/(thank|thanks|thx|appreciate)/i)) {
    return "You're very welcome! 😊 I'm always here to help. Feel free to ask me anything else about ForensiQ!";
  }

  // Goodbye
  if (query.match(/^(bye|goodbye|see you|later|gtg|got to go)(\s|!|\?|\.)*$/i)) {
    return "Goodbye! Feel free to come back anytime you need help with ForensiQ. Happy reconstructing! 👋";
  }

  // Platform general questions
  if (query.match(/(what is|tell me about|explain) forensiq/i) || query.match(/what (can|does) (it|this|forensiq) do/i)) {
    return `ForensiQ is a cutting-edge forensic 3D reconstruction platform! 🎯 We transform regular videos into detailed 3D scenes with millimeter precision.\n\nKey capabilities:\n🎥 Video → 3D reconstruction using COLMAP\n🎯 Automatic object detection & tracking (YOLOv8)\n📍 Interactive 3D visualization\n⏱️ Timeline event detection\n📸 Camera pose analysis\n\nPerfect for crime scene documentation, accident reconstruction, and forensic analysis. Want to know more about any specific feature?`;
  }

  // Upload / Getting started
  if (query.match(/(how|where).*(upload|start|begin|get started|new project)/i) || query.match(/upload/i)) {
    return `📤 Getting started with ForensiQ is easy!\n\n**To upload a video:**\n1️⃣ Go to your **Dashboard** (click Dashboard in the nav)\n2️⃣ Click the **Upload** or **New Project** button\n3️⃣ Select your video file (MP4, AVI, MOV)\n4️⃣ Wait 2-10 minutes for processing\n5️⃣ View your 3D reconstruction!\n\n💡 **Pro tips:**\n• Start with 1-2 minute videos for faster results\n• Good lighting = better quality\n• Stable camera movement works best\n\nReady to upload your first video?`;
  }

  // Dashboard
  if (query.match(/dashboard/i) && !query.match(/upload/i)) {
    return `📊 The Dashboard is your control center!\n\nHere you can:\n✅ Upload new videos for reconstruction\n📋 View all your projects\n⏳ Monitor processing status\n🎬 Access completed reconstructions\n🗑️ Manage and delete projects\n\nThink of it as your project hub - everything you need to manage your 3D reconstructions is right there. Click the Dashboard button in the top navigation to access it!`;
  }

  // Processing / Pipeline
  if (query.match(/(processing|pipeline|how long|wait|time|stages|progress)/i)) {
    return `⚙️ The ForensiQ reconstruction pipeline has 7 stages:\n\n1️⃣ **Upload** - Video uploaded\n2️⃣ **Feature Extraction** - Finding key points (SIFT/ORB)\n3️⃣ **Feature Matching** - Matching points across frames\n4️⃣ **3D Reconstruction** - Building sparse point cloud\n5️⃣ **Dense Reconstruction** - Creating detailed geometry\n6️⃣ **Object Detection** - Identifying objects (YOLOv8)\n7️⃣ **Tracking** - Following objects through time\n\n⏱️ **Total time:** 2-10 minutes (depends on video length)\n\nYou'll see a real-time progress bar showing which stage is running! The system works even if you close the tab. Want to know more about any specific stage?`;
  }

  // Trajectories
  if (query.match(/(trajectory|trajectories|path|track|movement|object.*mov)/i)) {
    return `🎯 **Trajectories** show how objects move through 3D space!\n\n**What you'll see:**\n🔴 Red paths showing object movement\n📍 Position data (X, Y, Z coordinates)\n📊 Confidence scores\n⚡ Uncertainty measurements\n📅 Frame ranges\n\n**How to use:**\n1. In the 3D viewer, you'll see red lines\n2. Click any trajectory to see details in the Info Panel\n3. Shows exact position at current frame\n4. Use timeline to follow movement over time\n\nTrajectories are perfect for analyzing suspect movements, tracking evidence, or understanding spatial relationships! Want to know more?`;
  }

  // 3D Viewer
  if (query.match(/(viewer|3d|scene|view|visual|navigation|controls|rotate)/i)) {
    return `🌟 The **3D Viewer** is where the magic happens!\n\n**Controls:**\n🖱️ Left Click + Drag → Rotate scene\n🖱️ Right Click + Drag → Pan around  \n🖱️ Scroll Wheel → Zoom in/out\n\n**What you see:**\n☁️ Point clouds (sparse & dense)\n🔴 Object trajectories (paths)\n📸 Camera frustums (recording positions)\n🎯 Object anchors (current positions)\n📏 Grid & axis helpers\n\n**Panels:**\n📊 Info Panel (left) - Trajectory details\n📋 Event List (right) - Timeline events\n⏯️ Timeline Slider (bottom) - Playback controls\n\nClick on any red trajectory to see detailed information! Need help with anything specific?`;
  }

  // Events / Timeline
  if (query.match(/(event|timeline|enter|exit|marker)/i)) {
    return `⏱️ **Timeline Events** automatically detect important moments!\n\n**Event types:**\n🟢 **Enter** - Object appears in scene\n🔵 **Move** - Significant movement detected\n🔴 **Exit** - Object leaves scene\n\n**How to use:**\n1. Check the Event List on the right side\n2. See color-coded markers on timeline\n3. Click any event to jump to that frame\n4. Automatically selects the relevant trajectory\n\nEvents help you quickly find key moments without scrubbing through every frame! Perfect for forensic analysis and evidence review.`;
  }

  // Camera poses
  if (query.match(/(camera|pose|frustum|position|recording)/i)) {
    return `📸 **Camera Pose Visualization** shows exactly where the camera was!\n\n**What you see:**\n📷 Pyramid-shaped frustums in the 3D scene\n👁️ Shows camera position & viewing direction\n🎬 One frustum per frame of video\n📐 Helps understand perspective & coverage\n\n**Why it's useful:**\n✅ See blind spots in recording\n✅ Understand viewing angles\n✅ Analyze scene coverage\n✅ Plan additional recording angles\n\nThe cyan/teal frustums trace the path of your camera through space! Pretty cool, right? 😎`;
  }

  // Navigation
  if (query.match(/(navbar|navigation|menu|home|logo|back)/i)) {
    return `🧭 **Navigation** is easy in ForensiQ!\n\n**Navbar** (top of every page):\n🏠 Click logo/FORENSIQ → Return to home\n📖 Features → Learn about capabilities\n👥 About → Platform information  \n📧 Contact → Get in touch\n📊 Dashboard → Your projects (when logged in)\n\n**Pro tip:** Clicking the ForensiQ logo from anywhere (including the 3D viewer) takes you straight back to the home page!\n\nWhere would you like to go?`;
  }

  // Info Panel
  if (query.match(/(info.*panel|details|information|stats|data)/i)) {
    return `📊 The **Info Panel** shows detailed trajectory information!\n\n**When you select a trajectory, you see:**\n🎯 Trajectory ID & object class\n📊 Confidence score\n📅 Frame range (start to end)\n📍 Current XYZ position\n⚡ Uncertainty (±error in meters)\n📈 Total points & duration\n\n**Location:** Appears on the left side when you click a trajectory\n\n**Toggle:** Use the Eye icon in top bar to show/hide\n\nIt's like a data dashboard for each detected object! Great for forensic analysis and documentation. Want to know what any specific field means?`;
  }

  // Technology / Technical
  if (query.match(/(technology|tech|colmap|yolo|algorithm|how.*work)/i)) {
    return `🔬 ForensiQ uses cutting-edge technology!\n\n**3D Reconstruction:**\n• COLMAP - Industry-standard structure-from-motion\n• Bundle adjustment for accuracy\n• Dense multi-view stereo\n\n**Object Detection:**\n• YOLOv8 - Latest real-time detection\n• Trained on COCO dataset\n• Multi-class detection\n\n**Rendering:**\n• React + Three.js + TypeScript\n• WebGL for 3D graphics\n• Real-time interaction\n\n**Backend:**\n• Python + FastAPI\n• Firebase storage\n• Scalable processing pipeline\n\nWant to dive deeper into any specific technology?`;
  }

  // Features list
  if (query.match(/(feature|capability|what can|able to)/i)) {
    return `✨ ForensiQ features:\n\n🎥 **3D Reconstruction** - Video to 3D scenes\n🎯 **Object Detection** - Auto-detect people, vehicles, objects\n📍 **Trajectory Tracking** - Follow objects through space\n⏱️ **Timeline Events** - Detect enter/exit/movement\n📸 **Camera Poses** - Visualize recording positions\n🌐 **Interactive Viewer** - Explore in 3D\n📊 **Data Analysis** - Position, confidence, uncertainty\n💾 **Project Management** - Save and organize reconstructions\n\nWhich feature interests you most? I can explain any of them in detail!`;
  }

  // Accuracy / Quality
  if (query.match(/(accuracy|precise|quality|how good|reliable)/i)) {
    return `🎯 ForensiQ delivers **millimeter-level precision**!\n\n**Accuracy factors:**\n✅ Video quality (lighting, resolution)\n✅ Camera movement (stable = better)\n✅ Feature richness (textured scenes)\n✅ Coverage (multiple viewing angles)\n\n**Quality metrics:**\n📊 Confidence scores per detection\n⚡ Uncertainty measurements (±meters)\n🎯 Reprojection error tracking\n\n**Best results when:**\n☀️ Good, consistent lighting\n📹 High resolution video (1080p+)\n🎬 Smooth, steady camera motion\n🏗️ Textured environments\n\nThe system shows uncertainty so you know how reliable each measurement is! Want tips for better quality?`;
  }

  // Troubleshooting
  if (query.match(/(problem|issue|error|not working|failed|bug)/i)) {
    return `🔧 Let me help troubleshoot!\n\n**Common issues:**\n\n❌ **Processing failed:**\n• Video format might not be supported\n• File too large or corrupted\n• Try a shorter video first\n\n❌ **Poor quality reconstruction:**\n• Check lighting in video\n• Reduce camera motion\n• Ensure textured environment\n\n❌ **Can't see results:**\n• Refresh the page\n• Check Dashboard for job status\n• Processing might still be running\n\n❌ **Navigation issues:**\n• Clear browser cache\n• Try different browser\n• Check internet connection\n\nStill having issues? Use the Contact form on the home page or let me know exactly what's happening!`;
  }

  // Pricing / Access
  if (query.match(/(price|cost|pay|free|subscription|plan|access)/i)) {
    return `💰 For pricing and access information:\n\nForensiQ is currently in active development! For information about access, pricing plans, or enterprise licensing, please:\n\n📧 Use the **Contact form** on our home page\n💬 Reach out to the ForensiQ team directly\n\nWe offer solutions for:\n• Law enforcement agencies\n• Forensic investigators  \n• Research institutions\n• Enterprise clients\n\nWant me to help you find the contact form?`;
  }

  // Account / Login
  if (query.match(/(account|login|sign up|register|password|logout)/i)) {
    return `👤 **Account Management:**\n\n**To get started:**\n1️⃣ Click **Get Access** or **Sign Up** in navbar\n2️⃣ Create your account\n3️⃣ Verify your email\n4️⃣ Log in to access Dashboard\n\n**Account features:**\n✅ Save all your projects\n✅ Track processing history\n✅ Manage reconstructions\n✅ Access from any device\n\n**Logout:** Click the logout icon in navbar (top right)\n\n**Forgot password?** Use the reset link on login page\n\nNeed help with account setup?`;
  }

  // Support / Help
  if (query.match(/(help|support|contact|stuck|confused)/i)) {
    return `💁 I'm here to help!\n\n**Ways to get help:**\n\n1️⃣ **Ask me!** I can answer questions about:\n   • How to use features\n   • Understanding the interface\n   • Troubleshooting issues\n   • Technical details\n\n2️⃣ **Contact Form** - On the home page\n   • Direct line to ForensiQ team\n   • For account/billing issues\n   • Technical support requests\n\n3️⃣ **In-app guidance**\n   • Tooltips and hints\n   • Control instructions in viewer\n   • Progress indicators\n\nWhat specifically can I help you with today?`;
  }

  // Small talk - weather, jokes, personal
  if (query.match(/(weather|joke|funny|tell me a|your name|who are you|where are you)/i)) {
    return `😊 I'm ForensiQ AI Assistant - your friendly guide to 3D forensic reconstruction! While I'd love to chat about anything, I'm especially knowledgeable about:\n\n🎯 ForensiQ features\n📹 Video reconstruction\n🔍 Forensic analysis\n💻 Using the platform\n🛠️ Troubleshooting\n\nI'm here 24/7 to help you make the most of ForensiQ! What would you like to know about the platform?`;
  }

  // Default - try to be helpful
  return `I'm not quite sure about that specific question, but I'm an expert on ForensiQ! 🤔\n\n**I can help you with:**\n\n📤 Uploading & processing videos\n🎬 Using the 3D viewer\n🎯 Understanding trajectories\n📊 Reading data & analysis\n⚙️ Platform features\n🔧 Troubleshooting\n\nCould you rephrase your question, or ask me about one of these topics? I'm here to help! 😊`;
};
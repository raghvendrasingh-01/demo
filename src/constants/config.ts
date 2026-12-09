type TSection = {
  p: string;
  h2: string;
  content?: string;
};

type TConfig = {
  html: {
    title: string;
    fullName: string;
    email: string;
    resumeUrl: string;
  };
  hero: {
    name: string;
    p: string[];
  };
  contact: {
    form: {
      name: {
        span: string;
        placeholder: string;
      };
      email: {
        span: string;
        placeholder: string;
      };
      message: {
        span: string;
        placeholder: string;
      };
    };
  } & TSection;
  sections: {
    about: Required<TSection>;
    tech: Required<TSection>;
    works: Required<TSection>;
  };
};

export const config: TConfig = {
  html: {
    title: "Raghvendra Singh",
    fullName: "Raghvendra Singh",
    email: "raghvendrasingh1811@gmail.com",
    resumeUrl: "/resume.pdf",
  },
  hero: {
    name: "Raghvendra Singh",
    p: [
      "Full-Stack & Agentic AI Engineer",
      "Building 3D web experiences & LLM-powered systems",
    ],
  },
  contact: {
    p: "Orbital Beacon • Open to Opportunities",
    h2: "Contact.",
    form: {
      name: {
        span: "Your Name",
        placeholder: "What's your name?",
      },
      email: { span: "Your Email", placeholder: "What's your email?" },
      message: {
        span: "Your Message",
        placeholder: "Tell me about your team, project, or idea...",
      },
    },
  },
  sections: {
    about: {
      p: "Stage 01 • Introduction",
      h2: "Overview.",
      content: `I'm a passionate Computer Science student with a strong foundation in Data Structures & Algorithms (DSA) and hands-on expertise in Java. My journey combines the art of Web Development with the cutting-edge world of AI-powered solutions.

I specialize in Agentic AI, seamlessly integrating and orchestrating multiple AI systems including ChatGPT, Perplexity, VEO, Gemini, AssemblyAI, ElevenLabs, Supabase, and more through their APIs. My approach focuses on creating intelligent, scalable, and practical applications that bridge AI with real-world problem-solving.

I thrive on learning new technologies, exploring innovative solutions, and collaborating on projects that push boundaries. Let's build something extraordinary together!`,
    },
    tech: {
      p: "Stage 02 • Technical Arsenal",
      h2: "Tech Constellation.",
      content:
        "An interactive 3D constellation of the core languages, frameworks, and infrastructure powering this portfolio. Hover or select any orbiting node to inspect its role and jump to the live apps it drives.",
    },
    works: {
      p: "Stage 03 • Live App Arcade",
      h2: "Projects.",
      content:
        "Every project below is a live, runnable application embedded directly inside this portfolio. Launch any app directly in-browser or inspect its system design and data flow.",
    },
  },
};

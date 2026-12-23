export type SocialIcon = "github" | "linkedin" | "resume";

export const site = {
  name: "Bhavdeep Arora",
  tagline: "building systems, tools, and research.",
  bio: "I build things across systems programming, machine learning and data tooling, and do empirical research in applied machine learning, quantitative finance and environmental modelling. I like taking ideas from experiment to production, with the rigour to test them and the discipline to make them reliable. Most of what's below started as a question I wanted answered.",
  interests:
    "As for my other interests, I play rugby, I'm an amateur woodworker (currently building a stormlight themed chess set), and an avid fantasy reader.",
  email: "bhavdeepsa@gmail.com",
  socials: [
    {
      label: "github",
      href: "https://github.com/bhavv04",
      icon: "github",
      tip: "where I occasionally do open source stuff",
    },
    {
      label: "linkedIn",
      href: "https://www.linkedin.com/in/bhavdeeparora",
      icon: "linkedin",
      tip: "where I post business updates",
    },
  ] satisfies { label: string; href: string; icon: SocialIcon; tip: string }[],
};

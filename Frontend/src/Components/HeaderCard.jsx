
import React from "react";
import {
  FaInstagram,
  FaFacebookF,
  FaXTwitter,
  FaEnvelope,
  FaPhone,
} from "react-icons/fa6";

export const HeaderCard = () => {
  return (
    <div className="w-full bg-[#3154A5] text-white border-b border-white/10">
      <div className="max-w-7xl mx-auto min-h-[38px] px-4 sm:px-8 flex items-center justify-between gap-3">

        <div className="flex items-center gap-2">
          <a
            href="https://instagram.com"
            target="_blank"
            rel="noreferrer"
            aria-label="Instagram"
            className="w-7 h-7 flex items-center justify-center rounded-full bg-white/10 hover:bg-[#762A7D] hover:-translate-y-0.5 transition-all duration-300"
          >
            <FaInstagram size={13} />
          </a>

          <a
            href="https://x.com"
            target="_blank"
            rel="noreferrer"
            aria-label="X"
            className="w-7 h-7 flex items-center justify-center rounded-full bg-white/10 hover:bg-white hover:text-[#3154A5] hover:-translate-y-0.5 transition-all duration-300"
          >
            <FaXTwitter size={12} />
          </a>

          <a
            href="https://facebook.com"
            target="_blank"
            rel="noreferrer"
            aria-label="Facebook"
            className="w-7 h-7 flex items-center justify-center rounded-full bg-white/10 hover:bg-[#5BC0E3] hover:-translate-y-0.5 transition-all duration-300"
          >
            <FaFacebookF size={12} />
          </a>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-[10px] md:text-xs font-medium tracking-wide text-white/80">
          <span className="w-1.5 h-1.5 rounded-full bg-[#5BC0E3]"></span>
          Expanding the Kingdom of God
        </div>

        <div className="flex items-center gap-3 sm:gap-5 text-[10px] sm:text-xs font-medium">

          <a
            href="mailto:info@example.com"
            className="flex items-center gap-1.5 text-white/90 hover:text-[#5BC0E3] transition-colors duration-300"
          >
            <FaEnvelope className="text-[#5BC0E3]" size={12} />
            <span className="hidden sm:inline">Email Us</span>
          </a>

          <span className="h-4 w-px bg-white/20"></span>

          <a
            href="tel:+254700000000"
            className="flex items-center gap-1.5 text-white/90 hover:text-[#5BC0E3] transition-colors duration-300"
          >
            <FaPhone className="text-[#5BC0E3]" size={11} />
            <span className="hidden sm:inline">Call Us</span>
          </a>

        </div>
      </div>
    </div>
  );
};

export default HeaderCard;

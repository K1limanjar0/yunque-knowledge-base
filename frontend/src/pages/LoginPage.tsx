import { BookOpenText, LockKeyhole, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import carouselImageOne from "../assets/login-carousel/wechat-card-1.webp";
import carouselImageTwo from "../assets/login-carousel/wechat-card-2.webp";
import carouselImageThree from "../assets/login-carousel/wechat-card-3.webp";
import type { LoginRequest } from "../api/types";
import { getNextCarouselIndex } from "../utils/loginCarousel";

interface LoginPageProps {
  notice?: string | null;
  onSubmit: (credentials: LoginRequest) => Promise<void>;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "当前无法登录，请稍后重试。";
}

const carouselSlides = [
  {
    image: carouselImageOne,
    title: "团队知识沉淀",
    description: "把项目经验、制度流程和关键资料整理成清晰的页面树。",
  },
  {
    image: carouselImageTwo,
    title: "灵感随时归档",
    description: "从日常沟通中提炼可复用内容，让信息不再散落。",
  },
  {
    image: carouselImageThree,
    title: "目标与日程同步",
    description: "围绕目标规划推进成员协作，重要节点一目了然。",
  },
];

export default function LoginPage({ notice, onSubmit }: LoginPageProps) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(notice ?? null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    setErrorMessage(notice ?? null);
  }, [notice]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((current) => getNextCarouselIndex(current, carouselSlides.length));
    }, 4500);

    return () => window.clearInterval(timer);
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await onSubmit({ username: username.trim(), password });
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <section className="auth-layout">
        <div className="auth-carousel" aria-label="云雀知识库场景轮播">
          <div className="auth-carousel__media">
            {carouselSlides.map((slide, index) => (
              <img
                key={slide.image}
                src={slide.image}
                alt={slide.title}
                className={index === activeSlide ? "is-active" : ""}
              />
            ))}
          </div>

          <div className="auth-carousel__caption" aria-live="polite">
            <p className="eyebrow">云雀知识库</p>
            <h2>{carouselSlides[activeSlide].title}</h2>
            <p>{carouselSlides[activeSlide].description}</p>
          </div>

          <div className="auth-carousel__dots" aria-label="切换登录页图片">
            {carouselSlides.map((slide, index) => (
              <button
                key={slide.title}
                className={index === activeSlide ? "is-active" : ""}
                type="button"
                onClick={() => setActiveSlide(index)}
                aria-label={`查看${slide.title}`}
              />
            ))}
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-panel__logo">
            <div className="auth-logo">
              <span className="auth-logo__icon">云</span>
            </div>
          </div>
          <div className="auth-panel__copy">
            <p className="eyebrow">本地团队知识库</p>
            <h1>云雀知识库</h1>
            <p>登录后记录笔记、整理分组，并管理多人协作账号。</p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <label>
              <span>用户名</span>
              <div className="field">
                <UserRound size={16} />
                <input
                  autoComplete="username"
                  name="username"
                  type="text"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  required
                />
              </div>
            </label>

            <label>
              <span>密码</span>
              <div className="field">
                <LockKeyhole size={16} />
                <input
                  autoComplete="current-password"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </div>
            </label>

            {errorMessage ? (
              <div className="form-message form-message--error" role="alert">
                {errorMessage}
              </div>
            ) : null}

            <button className="primary-button primary-button--wide" type="submit" disabled={isSubmitting}>
              <BookOpenText size={16} />
              <span>{isSubmitting ? "正在登录..." : "登录"}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}

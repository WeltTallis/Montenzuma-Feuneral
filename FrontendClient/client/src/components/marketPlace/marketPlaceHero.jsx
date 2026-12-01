import React from 'react';
import styled from 'styled-components';
import { ArrowRight, Flower2, HeartHandshake } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';

const Hero = styled.section`
  position: relative;
  isolation: isolate;
  min-height: min(680px, 78vh);
  display: flex;
  align-items: center;
  overflow: hidden;
  background: #17221f url('/Funeral_Plan_hero.webp') center 43% / cover no-repeat;
  color: #fff;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(90deg, rgba(14, 25, 22, .91) 0%, rgba(14, 25, 22, .74) 46%, rgba(14, 25, 22, .14) 100%);
  }

  @media (max-width: 640px) {
    min-height: 620px;
    background-position: 61% center;
    &::before { background: linear-gradient(90deg, rgba(14,25,22,.88), rgba(14,25,22,.56)); }
  }
`;

const HeroContent = styled.div`
  width: min(1180px, 100%);
  margin: 0 auto;
  padding: 84px 32px 96px;

  @media (max-width: 640px) { padding: 68px 22px 86px; }
`;

const Eyebrow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  color: #d5bd8c;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .2em;
  text-transform: uppercase;
`;

const Title = styled.h1`
  max-width: 760px;
  margin: 22px 0 18px;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(44px, 7vw, 82px);
  font-weight: 500;
  letter-spacing: -.045em;
  line-height: .98;

  em { color: #d5bd8c; font-weight: 400; }
`;

const Intro = styled.p`
  max-width: 540px;
  margin: 0;
  color: rgba(255,255,255,.78);
  font-size: clamp(15px, 2vw, 18px);
  line-height: 1.75;
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
`;

const Action = styled.button`
  min-height: 50px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 0 20px;
  border: 1px solid ${p => p.$primary ? '#d5bd8c' : 'rgba(255,255,255,.38)'};
  background: ${p => p.$primary ? '#d5bd8c' : 'rgba(255,255,255,.06)'};
  color: ${p => p.$primary ? '#18211e' : '#fff'};
  font: 700 13px/1 inherit;
  cursor: pointer;
  transition: background .2s ease, border-color .2s ease, transform .2s ease;

  &:hover { transform: translateY(-2px); background: ${p => p.$primary ? '#e4d2ac' : 'rgba(255,255,255,.14)'}; }
  &:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
`;

export default function MarketplaceHero() {
  const navigate = useNavigate();
  const { slug } = useParams();
  const flowersPath = slug ? `/${slug}/flower-samples` : '/flower-samples';

  return (
    <Hero aria-labelledby="funeral-marketplace-title">
      <HeroContent>
        <Eyebrow><HeartHandshake size={17} /> Montezuma Monalisa Funeral Care</Eyebrow>
        <Title id="funeral-marketplace-title">Thoughtful care,<br /><em>when it matters most.</em></Title>
        <Intro>
          Find dignified coffins, meaningful floral tributes, and the practical support your family needs—all in one place.
        </Intro>
        <Actions>
          <Action $primary onClick={() => navigate('/marketplace/shop?category=coffins')}>
            Explore coffins <ArrowRight size={17} />
          </Action>
          <Action onClick={() => navigate(flowersPath)}>
            Browse flowers <Flower2 size={17} />
          </Action>
        </Actions>
      </HeroContent>
    </Hero>
  );
}

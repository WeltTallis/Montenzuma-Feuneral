import React, { useState } from 'react';
import styled from 'styled-components';
import { Flower2, HeartHandshake, Menu, ShoppingBag, X } from 'lucide-react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import { useCart } from './context/CartContext';

const Header = styled.header`
  position: sticky;
  z-index: 1000;
  top: 0;
  border-bottom: 1px solid #e8e4db;
  background: rgba(250, 249, 245, .96);
  backdrop-filter: blur(14px);
`;
const Bar = styled.div`
  width: min(1240px, 100%);
  min-height: 76px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 22px;
  margin: 0 auto;
  padding: 0 28px;
  @media (max-width: 640px) { min-height: 66px; padding: 0 18px; }
`;
const Brand = styled.button`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #263d32;
  text-align: left;
  cursor: pointer;
`;
const BrandMark = styled.span`
  width: 39px;
  height: 39px;
  display: grid;
  place-items: center;
  border: 1px solid #c9b78e;
  color: #365c4b;
`;
const BrandText = styled.span`
  display: grid;
  gap: 3px;
  strong { font: 600 15px Georgia, 'Times New Roman', serif; letter-spacing: .01em; }
  small { color: #8a7047; font-size: 8px; font-weight: 800; letter-spacing: .18em; text-transform: uppercase; }
`;
const Links = styled.nav`
  display: flex;
  align-items: center;
  gap: clamp(16px, 3vw, 34px);
  @media (max-width: 760px) { display: none; }
`;
const Link = styled(NavLink)`
  color: #666e66;
  font-size: 12px;
  font-weight: 650;
  text-decoration: none;
  transition: color .18s ease;
  &:hover, &.active { color: #365c4b; }
`;
const HeaderActions = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;
const CartButton = styled.button`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 12px;
  border: 1px solid #dcd8ce;
  background: transparent;
  color: #31483c;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  &:hover { border-color: #365c4b; background: #f1f0e9; }
`;
const Count = styled.span`
  min-width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  padding: 0 4px;
  border-radius: 50%;
  background: #365c4b;
  color: #fff;
  font-size: 9px;
`;
const MenuButton = styled.button`
  display: none;
  width: 40px;
  height: 40px;
  place-items: center;
  border: 1px solid #dcd8ce;
  background: transparent;
  color: #31483c;
  cursor: pointer;
  @media (max-width: 760px) { display: grid; }
`;
const MobileNav = styled.nav`
  display: ${p => p.$open ? 'grid' : 'none'};
  gap: 2px;
  padding: 0 18px 14px;
  @media (min-width: 761px) { display: none; }
  a { padding: 12px 10px; border-top: 1px solid #e8e4db; color: #46574c; font-size: 13px; text-decoration: none; }
`;

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { slug } = useParams();
  const { getTotalItems } = useCart();
  const root = slug ? `/${slug}/marketplace` : '/marketplace';
  const flowerGallery = slug ? `/${slug}/flower-samples` : '/flower-samples';

  const closeMenu = () => setMenuOpen(false);

  return (
    <Header>
      <Bar>
        <Brand type="button" onClick={() => navigate(root)} aria-label="Montezuma Monalisa Funeral Care Marketplace home">
          <BrandMark><HeartHandshake size={20} strokeWidth={1.5} /></BrandMark>
          <BrandText><strong>Montezuma Monalisa</strong><small>Funeral Care Marketplace</small></BrandText>
        </Brand>

        <Links aria-label="Marketplace navigation">
          <Link to={root} end>Home</Link>
          <Link to={`${root}/shop?category=coffins`}>Coffins</Link>
          <Link to={flowerGallery}>Flowers</Link>
          <Link to={`${root}/shop?category=memorial`}>Memorial care</Link>
        </Links>

        <HeaderActions>
          <CartButton type="button" onClick={() => navigate(`${root}/cart`)} aria-label={`Open basket, ${getTotalItems()} items`}>
            <ShoppingBag size={16} /> <span>Basket</span><Count>{getTotalItems()}</Count>
          </CartButton>
          <MenuButton type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </MenuButton>
        </HeaderActions>
      </Bar>

      <MobileNav $open={menuOpen} aria-label="Mobile marketplace navigation">
        <Link to={root} end onClick={closeMenu}>Home</Link>
        <Link to={`${root}/shop?category=coffins`} onClick={closeMenu}>Coffins</Link>
        <Link to={flowerGallery} onClick={closeMenu}><Flower2 size={14} /> Flowers</Link>
        <Link to={`${root}/shop?category=memorial`} onClick={closeMenu}>Memorial care</Link>
      </MobileNav>
    </Header>
  );
}

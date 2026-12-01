import React, { useCallback, useEffect, useState } from 'react';
import styled from 'styled-components';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Flower2, HeartHandshake, LoaderCircle, Package, X } from 'lucide-react';
import MarketplaceHero from '../marketPlaceHero';
import { createCoffinReservation, getOnlineShopCatalog } from '../api';

const Page = styled.main`
  min-height: 100vh;
  padding-bottom: 72px;
  background: #f7f5ef;
  color: #202a26;
  font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
`;
const Section = styled.section`
  width: min(1180px, 100%);
  margin: 0 auto;
  padding: 64px 28px 0;
  @media (max-width: 640px) { padding: 46px 18px 0; }
`;
const SectionHead = styled.div`
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 22px;
  @media (max-width: 560px) { align-items: start; flex-direction: column; }
`;
const Kicker = styled.p`
  margin: 0 0 8px;
  color: #8a7047;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .19em;
  text-transform: uppercase;
`;
const Heading = styled.h2`
  margin: 0;
  color: #1d2924;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(30px, 4vw, 43px);
  font-weight: 500;
  letter-spacing: -.035em;
`;
const Description = styled.p`
  max-width: 560px;
  margin: 9px 0 0;
  color: #70756f;
  font-size: 14px;
  line-height: 1.7;
`;
const LinkButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 0;
  border: 0;
  background: transparent;
  color: #365c4b;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  &:hover { color: #8a7047; }
`;
const CatalogGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  @media (max-width: 900px) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  @media (max-width: 560px) { grid-template-columns: 1fr; }
`;
const Product = styled.article`
  overflow: hidden;
  border: 1px solid #e8e4db;
  background: #fff;
`;
const ProductImage = styled.div`
  position: relative;
  height: 230px;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: linear-gradient(145deg, #e9e4d9, #d8dfd6);
  color: #52675b;
  img { width: 100%; height: 100%; object-fit: cover; }
  @media (max-width: 560px) { height: 250px; }
`;
const ProductBody = styled.div`
  padding: 19px 20px 20px;
`;
const Tag = styled.span`
  color: #8a7047;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .16em;
  text-transform: uppercase;
`;
const ProductTitle = styled.h3`
  margin: 8px 0 5px;
  color: #202a26;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 23px;
  font-weight: 500;
`;
const ProductMeta = styled.p`
  min-height: 21px;
  margin: 0;
  color: #727770;
  font-size: 12px;
`;
const ProductFoot = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 18px;
  padding-top: 15px;
  border-top: 1px solid #efede7;
`;
const Price = styled.strong`
  color: #263d32;
  font-size: 15px;
`;
const PrimaryButton = styled.button`
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 13px;
  border: 1px solid #243b30;
  background: #243b30;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  &:hover:not(:disabled) { background: #365c4b; border-color: #365c4b; }
  &:disabled { opacity: .6; cursor: wait; }
`;
const Notice = styled.div`
  padding: 18px 20px;
  border: 1px solid #e8e4db;
  background: #fff;
  color: #70756f;
  font-size: 13px;
  line-height: 1.6;
`;
const SupportBand = styled.section`
  width: min(1124px, calc(100% - 56px));
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 20px;
  margin: 64px auto 0;
  padding: 24px 28px;
  border: 1px solid #e4dfd3;
  background: #eeece4;
  color: #365c4b;
  h3 { margin: 0 0 4px; color: #25352d; font: 500 21px Georgia, serif; }
  p { margin: 0; color: #70756f; font-size: 12px; line-height: 1.6; }
  @media (max-width: 640px) {
    width: calc(100% - 36px);
    grid-template-columns: auto 1fr;
    padding: 20px;
    > button { grid-column: 1 / -1; }
  }
`;
const Overlay = styled.div`
  position: fixed;
  z-index: 2000;
  inset: 0;
  display: grid;
  place-items: center;
  padding: 18px;
  background: rgba(15, 24, 20, .68);
`;
const Dialog = styled.div`
  width: min(480px, 100%);
  max-height: 92vh;
  overflow-y: auto;
  padding: 27px;
  background: #fbfaf6;
  box-shadow: 0 24px 80px rgba(0,0,0,.25);
`;
const DialogHead = styled.div`
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 18px;
  h2 { margin: 4px 0 0; color: #202a26; font: 500 28px Georgia, serif; }
`;
const CloseButton = styled.button`
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border: 1px solid #e4dfd3;
  background: transparent;
  color: #52675b;
  cursor: pointer;
`;
const Form = styled.form`
  display: grid;
  gap: 13px;
  margin-top: 20px;
  label { display: grid; gap: 6px; color: #626961; font-size: 11px; font-weight: 700; }
  input { width: 100%; min-height: 43px; padding: 0 11px; border: 1px solid #dcd8ce; background: #fff; color: #202a26; font: inherit; }
  input:focus { outline: 2px solid #b5a27a; outline-offset: 1px; }
`;
const Status = styled.p`
  margin: 0;
  color: ${p => p.$error ? '#a33b35' : '#365c4b'};
  font-size: 12px;
  line-height: 1.55;
`;

const money = (value) => `KES ${Number(value || 0).toLocaleString('en-KE')}`;

export default function Home() {
  const navigate = useNavigate();
  const { slug } = useParams();
  const flowersPath = slug ? `/${slug}/flower-samples` : '/flower-samples';
  const [catalog, setCatalog] = useState({ coffins: [], flowers: [], errors: {} });
  const [loading, setLoading] = useState(true);
  const [selectedCoffin, setSelectedCoffin] = useState(null);
  const [reservation, setReservation] = useState({ name: '', phone: '', deceased: '', serviceDate: '' });
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    const result = await getOnlineShopCatalog();
    setCatalog(result);
    setLoading(false);
  }, []);

  useEffect(() => { loadCatalog(); }, [loadCatalog]);

  const reserveCoffin = async (event) => {
    event.preventDefault();
    if (!reservation.name.trim() || !reservation.phone.trim()) {
      setStatus({ error: true, text: 'Please enter your name and phone number so our team can confirm the reservation.' });
      return;
    }

    setSubmitting(true);
    setStatus(null);
    try {
      const price = Number(selectedCoffin.exact_price ?? selectedCoffin.price?.org ?? selectedCoffin.price ?? 0);
      const result = await createCoffinReservation({
        coffin_id: selectedCoffin.source_id,
        coffin_name: selectedCoffin.type || selectedCoffin.name,
        color: selectedCoffin.color,
        size: selectedCoffin.size || '',
        quantity: 1,
        booked_by: reservation.name.trim(),
        client_name: reservation.name.trim(),
        client_phone: reservation.phone.trim(),
        booked_for: reservation.deceased.trim() || undefined,
        deceased_name: reservation.deceased.trim() || undefined,
        service_date: reservation.serviceDate || undefined,
        amount: price,
        deposit: 0,
      });

      if (!result.data?.success) throw new Error(result.data?.message || 'Could not submit the reservation.');
      setStatus({ error: false, text: 'Reservation request received. Our team will contact you to confirm the details.' });
      setReservation({ name: '', phone: '', deceased: '', serviceDate: '' });
      await loadCatalog();
    } catch (error) {
      setStatus({ error: true, text: error.response?.data?.message || error.message || 'Unable to send your request. Please sign in and try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page>
      <MarketplaceHero />

      <Section>
        <SectionHead>
          <div>
            <Kicker>Made with care</Kicker>
            <Heading>Dignified coffin collection</Heading>
            <Description>Browse available coffin styles from our inventory. Send a reservation request and our care team will help with the next steps.</Description>
          </div>
        </SectionHead>

        {loading ? (
          <Notice><LoaderCircle size={16} /> Loading current coffin availability…</Notice>
        ) : catalog.coffins.length ? (
          <CatalogGrid>
            {catalog.coffins.slice(0, 6).map((coffin) => {
              const price = coffin.exact_price ?? coffin.price?.org ?? coffin.price;
              const availability = Number(coffin.quantity ?? coffin.stock ?? 0);
              return (
                <Product key={coffin.source_id}>
                  <ProductImage>
                    {coffin.img ? <img src={coffin.img} alt={coffin.title} loading="lazy" /> : <Package size={42} strokeWidth={1.2} />}
                  </ProductImage>
                  <ProductBody>
                    <Tag>{coffin.color || 'Funeral collection'}{coffin.size ? ` · ${coffin.size}` : ''}</Tag>
                    <ProductTitle>{coffin.title}</ProductTitle>
                    <ProductMeta>{availability > 0 ? `${availability} currently available` : 'Made to order · request a reservation'}</ProductMeta>
                    <ProductFoot>
                      <Price>{money(price)}</Price>
                      <PrimaryButton onClick={() => { setSelectedCoffin(coffin); setStatus(null); }}>
                        Reserve <ArrowRight size={14} />
                      </PrimaryButton>
                    </ProductFoot>
                  </ProductBody>
                </Product>
              );
            })}
          </CatalogGrid>
        ) : (
          <Notice>
            {catalog.errors.coffins
              ? 'Coffin availability is temporarily unavailable. Please sign in or contact our team for current options.'
              : 'Our team can help you choose a coffin. Contact us for available styles and pricing.'}
          </Notice>
        )}
      </Section>

      <Section>
        <SectionHead>
          <div>
            <Kicker>Floral tributes</Kicker>
            <Heading>Flowers to honour their memory</Heading>
            <Description>Explore arrangements, choose the flowers that feel right, and submit a booking with your service details.</Description>
          </div>
          <LinkButton onClick={() => navigate(flowersPath)}>View all arrangements <ArrowRight size={15} /></LinkButton>
        </SectionHead>

        {loading ? (
          <Notice>Loading flower arrangements…</Notice>
        ) : catalog.flowers.length ? (
          <CatalogGrid>
            {catalog.flowers.slice(0, 3).map((flower) => (
              <Product key={flower.source_id}>
                <ProductImage>
                  {flower.img ? <img src={flower.img} alt={flower.title} loading="lazy" /> : <Flower2 size={42} strokeWidth={1.2} />}
                </ProductImage>
                <ProductBody>
                  <Tag>Florist arrangement</Tag>
                  <ProductTitle>{flower.title}</ProductTitle>
                  <ProductMeta>{flower.description || 'Personalised floral tribute · booking required'}</ProductMeta>
                  <ProductFoot>
                    <Price>Made to order</Price>
                    <PrimaryButton onClick={() => navigate(flowersPath)}>Book flowers <ArrowRight size={14} /></PrimaryButton>
                  </ProductFoot>
                </ProductBody>
              </Product>
            ))}
          </CatalogGrid>
        ) : (
          <Notice>
            {catalog.errors.flowers ? 'Flower arrangements are temporarily unavailable.' : 'Browse the flower gallery to choose an arrangement and make a booking.'}
          </Notice>
        )}
      </Section>

      <SupportBand>
        <HeartHandshake size={30} strokeWidth={1.4} />
        <div>
          <h3>Need help planning a funeral?</h3>
          <p>Our team can guide you through arrangements with patience and care.</p>
        </div>
        <LinkButton onClick={() => navigate(slug ? `/${slug}/contact` : '/contact')}>Speak with our team <ArrowRight size={15} /></LinkButton>
      </SupportBand>

      {selectedCoffin && (
        <Overlay onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) setSelectedCoffin(null); }}>
          <Dialog role="dialog" aria-modal="true" aria-labelledby="coffin-reservation-title">
            <DialogHead>
              <div><Kicker>Coffin reservation</Kicker><h2 id="coffin-reservation-title">{selectedCoffin.title}</h2></div>
              <CloseButton type="button" aria-label="Close" disabled={submitting} onClick={() => setSelectedCoffin(null)}><X size={18} /></CloseButton>
            </DialogHead>
            <Description>Share your contact details and our team will call to confirm availability and arrangements.</Description>
            <Form onSubmit={reserveCoffin}>
              <label>Your name<input required value={reservation.name} onChange={(e) => setReservation({ ...reservation, name: e.target.value })} autoComplete="name" /></label>
              <label>Phone number<input required type="tel" value={reservation.phone} onChange={(e) => setReservation({ ...reservation, phone: e.target.value })} autoComplete="tel" /></label>
              <label>Name of the deceased (optional)<input value={reservation.deceased} onChange={(e) => setReservation({ ...reservation, deceased: e.target.value })} /></label>
              <label>Service date (optional)<input type="date" value={reservation.serviceDate} onChange={(e) => setReservation({ ...reservation, serviceDate: e.target.value })} /></label>
              {status && <Status $error={status.error} role="status">{status.text}</Status>}
              <PrimaryButton type="submit" disabled={submitting}>
                {submitting ? 'Sending request…' : 'Send reservation request'} {submitting ? <LoaderCircle size={15} /> : <ArrowRight size={15} />}
              </PrimaryButton>
            </Form>
          </Dialog>
        </Overlay>
      )}
    </Page>
  );
}

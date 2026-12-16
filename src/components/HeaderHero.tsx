import { STS_LOGO_DATA_URI } from '../data/equipmentData';

export function HeaderHero() {
  return (
    <>
      <header className="bg-white border-b-[5px] border-[#108820] shadow-[0_2px_14px_rgba(10,92,22,0.13)]">
        <div className="w-full px-5 sm:px-8 py-2.5">
          <img
            src={STS_LOGO_DATA_URI}
            alt="STS — Special Technical Services L.L.C."
            className="block h-12 sm:h-16 w-auto"
          />
        </div>
      </header>

      <section
        aria-label="Workshop overview"
        className="text-white px-5 sm:px-8 pt-[clamp(26px,5vh,46px)] pb-[70px]"
        style={{
          background: 'linear-gradient(120deg, #0a5c16 0%, #108820 55%, #2f9e86 100%)',
        }}
      >
        <div className="w-full">
          <h1 className="text-[clamp(1.5rem,3.6vw,2.1rem)] font-bold tracking-[0.01em] mb-1.5 leading-tight">
            GHALA PLANT WORKSHOP CERTIFICATES
          </h1>
          <p className="text-[#d6f3dc] m-0">
            Search equipment, filter by status, location or certificate, and open any item to see its QR code.
          </p>
        </div>
      </section>
    </>
  );
}

const BG = { fill: 'var(--bg)' }

/**
 * Logo "alicerce" nas cores do tema: por isso é SVG embutido, e não <img>, que não
 * enxerga as variáveis CSS. O ícone do app instalado é outro arquivo (public/icons/) e
 * não muda. Sem `label`, é só decoração para o leitor de tela.
 */
function Logo({ className, size, label }: { className?: string; size: number; label?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={className}
      style={{ color: 'var(--primary)' }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <rect width="512" height="512" style={BG}/>
      <g fill="currentColor">
        {/* Selo com o nome */}
        <rect x="70" y="92" width="372" height="108" fill="none" stroke="currentColor" strokeWidth="12"/>
        <text x="256" y="168" textAnchor="middle" fontFamily="Poppins, Montserrat, 'Helvetica Neue', Arial, sans-serif" fontWeight="700" fontSize="76" textLength="300" lengthAdjust="spacingAndGlyphs">alicerce</text>

        {/* Placa redonda */}
        <circle cx="256" cy="345" r="94" fill="none" stroke="currentColor" strokeWidth="16"/>

        {/* Carro de frente */}
        <g transform="translate(256 345) scale(1.05)">
          <path d="M-38,-26 L-29,-52 Q-27,-58 -20,-58 L20,-58 Q27,-58 29,-52 L38,-26 Z"/>
          <rect x="-52" y="-30" width="104" height="52" rx="13"/>
          <rect x="-60" y="-20" width="12" height="10" rx="4"/>
          <rect x="48" y="-20" width="12" height="10" rx="4"/>
          <rect x="-42" y="18" width="22" height="22" rx="5"/>
          <rect x="20" y="18" width="22" height="22" rx="5"/>
          <g style={BG}>
            <path d="M-29,-30 L-22,-47 Q-21,-49 -19,-49 L19,-49 Q21,-49 22,-47 L29,-30 Z"/>
            <circle cx="-34" cy="-7" r="6.5"/>
            <circle cx="34" cy="-7" r="6.5"/>
          </g>
        </g>
      </g>
    </svg>
  )
}

export default Logo

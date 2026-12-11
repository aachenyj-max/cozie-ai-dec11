(() => {
  const svgUrl = svg => 'data:image/svg+xml,' + encodeURIComponent(svg.trim());
  const signal = svgUrl(`
<svg preserveAspectRatio="none" overflow="visible" style="display: block;" width="18" height="12" viewBox="0 0 18 12" fill="none" xmlns="http://www.w3.org/2000/svg">
<g id="Frame" clip-path="url(#clip0_0_63)">
<path id="Vector" d="M2 8H1C0.447715 8 0 8.44772 0 9V11C0 11.5523 0.447715 12 1 12H2C2.55228 12 3 11.5523 3 11V9C3 8.44772 2.55228 8 2 8Z" fill="#240F1B"/>
<path id="Vector_2" d="M7 5.5H6C5.44772 5.5 5 5.94772 5 6.5V11C5 11.5523 5.44772 12 6 12H7C7.55228 12 8 11.5523 8 11V6.5C8 5.94772 7.55228 5.5 7 5.5Z" fill="#240F1B"/>
<path id="Vector_3" d="M12 3H11C10.4477 3 10 3.44772 10 4V11C10 11.5523 10.4477 12 11 12H12C12.5523 12 13 11.5523 13 11V4C13 3.44772 12.5523 3 12 3Z" fill="#240F1B"/>
<path id="Vector_4" d="M17 0H16C15.4477 0 15 0.447715 15 1V11C15 11.5523 15.4477 12 16 12H17C17.5523 12 18 11.5523 18 11V1C18 0.447715 17.5523 0 17 0Z" fill="#240F1B"/>
</g>
<defs>
<clipPath id="clip0_0_63">
<rect width="18" height="12" fill="white"/>
</clipPath>
</defs>
</svg>
  `);
  const battery = svgUrl(`
<svg preserveAspectRatio="none" overflow="visible" style="display: block;" width="28" height="13" viewBox="0 0 28 13" fill="none" xmlns="http://www.w3.org/2000/svg">
<g id="Frame" clip-path="url(#clip0_0_91)">
<path id="Vector" opacity="0.4" d="M4 0.5H21C22.933 0.5 24.5 2.067 24.5 4V9C24.5 10.933 22.933 12.5 21 12.5H4C2.067 12.5 0.5 10.933 0.5 9V4C0.5 2.067 2.067 0.5 4 0.5Z" stroke="#240F1B"/>
<path id="Vector_2" d="M20.5 2.5H4.5C3.39543 2.5 2.5 3.39543 2.5 4.5V8.5C2.5 9.60457 3.39543 10.5 4.5 10.5H20.5C21.6046 10.5 22.5 9.60457 22.5 8.5V4.5C22.5 3.39543 21.6046 2.5 20.5 2.5Z" fill="#240F1B"/>
<path id="Vector_3" opacity="0.4" d="M27.5 5.25C27.5 4.83579 27.1642 4.5 26.75 4.5C26.3358 4.5 26 4.83579 26 5.25V7.75C26 8.16421 26.3358 8.5 26.75 8.5C27.1642 8.5 27.5 8.16421 27.5 7.75V5.25Z" fill="#240F1B"/>
</g>
<defs>
<clipPath id="clip0_0_91">
<rect width="28" height="13" fill="white"/>
</clipPath>
</defs>
</svg>
  `);
  const wifi = svgUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="18" height="13" viewBox="26 0 18 13">
<path id="Wifi" d="M26.6886 5.10279C27.1078 5.53412 27.7612 5.46018 28.2914 4.99188C30.042 3.41444 32.2242 2.60107 34.6652 2.60107C37.1063 2.60107 39.3008 3.43908 41.0391 4.99188C41.5569 5.4725 42.2104 5.5218 42.6419 5.10279C43.0734 4.65913 43.135 3.99365 42.6912 3.52535C40.8419 1.63981 37.8214 0.333496 34.6652 0.333496C31.5091 0.333496 28.4763 1.65214 26.6393 3.53767C26.1955 3.99365 26.2448 4.65913 26.6886 5.11511V5.10279ZM29.7338 8.19605C30.2146 8.66436 30.831 8.61506 31.3735 8.17141C32.2612 7.46895 33.4447 6.98833 34.6652 7.00065C35.8735 7.00065 37.057 7.46895 37.957 8.18373C38.4994 8.62739 39.1405 8.65203 39.609 8.18373C40.0652 7.71543 40.1392 7.00065 39.6583 6.55699C38.4625 5.48483 36.6625 4.73308 34.6776 4.73308C32.6927 4.73308 30.8804 5.48483 29.6968 6.55699C29.2776 6.95135 29.1913 7.62916 29.7461 8.19605H29.7338ZM33.8516 12.2875C34.3817 12.7928 34.9365 12.7928 35.4666 12.2875L36.4652 11.3263C36.9954 10.8087 37.1063 10.1555 36.5022 9.71188C35.9967 9.35449 35.3556 9.12034 34.6652 9.12034C33.9748 9.12034 33.3214 9.35449 32.8283 9.7242C32.2242 10.1555 32.3475 10.821 32.8776 11.3263L33.8639 12.2875H33.8516Z" fill-rule="evenodd" clip-rule="evenodd" fill="#240F1B"/>
</svg>
  `);

  const styles = `
    .cozie-status-bar {
      position:absolute; inset:0 0 auto; height:54px; z-index:1;
      pointer-events:none; color:#240f1b;
    }
    .cozie-status-time {
      position:absolute; left:clamp(36px, 13%, 52px); top:18px; margin:0;
      font:600 17px/normal "Aeonik Soft Pro","Avenir Next",Arial,sans-serif;
      letter-spacing:-.17px; white-space:nowrap;
    }
    .cozie-status-signal, .cozie-status-wifi, .cozie-status-battery {
      position:absolute; background-repeat:no-repeat; background-position:center;
    }
    .cozie-status-signal { right:calc(clamp(24px, 9%, 36px) + 56px); top:22px; width:18px; height:12px; background-image:url("${signal}"); }
    .cozie-status-wifi { right:calc(clamp(24px, 9%, 36px) + 32px); top:21px; width:18px; height:13px; background-image:url("${wifi}"); }
    .cozie-status-battery { right:clamp(24px, 9%, 36px); top:21px; width:28px; height:13px; background-image:url("${battery}"); }
    .cozie-status-bar.is-dark { color:#fff; }
    .cozie-status-bar.is-dark > i { filter:brightness(0) invert(1); }
  `;

  function install(target) {
    const style = document.createElement('style');
    style.textContent = styles;
    target.append(style);
  }
  function markup(dark = false) {
    return '<div class="cozie-status-bar' + (dark ? ' is-dark' : '') + '" aria-hidden="true">' +
      '<span class="cozie-status-time">9:41</span><i class="cozie-status-signal"></i>' +
      '<i class="cozie-status-wifi"></i><i class="cozie-status-battery"></i></div>';
  }

  globalThis.CozieStatusBar = { install, markup };
  install(document.head);

  document.addEventListener('DOMContentLoaded', () => {
    const shell = document.querySelector('#air2-phone-shell');
    // Keep the simulated system indicators above screen redraws and notices.
    shell?.insertAdjacentHTML('beforeend', markup());
  },{ once:true });
})();

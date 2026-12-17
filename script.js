if (piece) {
        const span = document.createElement("span");
        span.className = `piece ${piece.color}`;
        span.innerHTML = pieceSVG(piece.color, piece.type);
        btn.appendChild(span);
      }


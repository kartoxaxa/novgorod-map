(function () {
  'use strict';

  const cities = [
    'Великий Новгород',
    'Трегубово',
    'Батецкий',
    'Мшинская'
  ];
  let activeCity = cities[0];
  const points = [];

  const toolbar = document.getElementById('toolbar');
  const log = document.getElementById('log');
  const output = document.getElementById('output');
  const img = document.getElementById('fragment');

  function renderToolbar() {
    toolbar.innerHTML = '';
    cities.forEach((city) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = city;
      button.className = city === activeCity ? 'active' : '';
      button.addEventListener('click', () => {
        activeCity = city;
        renderToolbar();
      });
      toolbar.appendChild(button);
    });
  }

  function render() {
    log.innerHTML = '';
    points.forEach((point) => {
      const li = document.createElement('li');
      li.textContent = `${point.city}: x=${point.x}, y=${point.y}`;
      log.appendChild(li);
    });
    output.textContent = JSON.stringify(points, null, 2);
  }

  img.addEventListener('click', (event) => {
    const rect = img.getBoundingClientRect();
    const x = Math.round((event.clientX - rect.left) * img.naturalWidth / rect.width);
    const y = Math.round((event.clientY - rect.top) * img.naturalHeight / rect.height);
    points.push({ city: activeCity, x, y });
    render();
  });

  renderToolbar();
  render();
})();

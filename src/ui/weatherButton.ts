import { CHOICES, type createWeather } from '../environment/weather';
import { translated, words } from './language';

/** One button that steps through the kinds of weather. */
export function weatherButton(button: HTMLElement, weather: ReturnType<typeof createWeather>) {
  const value = button.querySelector('.value')!;
  function show() {
    value.textContent = words().weather[weather.choice];
  }
  button.onclick = (e) => {
    // Keep the menu open, so the next click shows the next weather.
    e.stopPropagation();
    weather.choose(CHOICES[(CHOICES.indexOf(weather.choice) + 1) % CHOICES.length]);
    show();
  };
  translated(show);
}

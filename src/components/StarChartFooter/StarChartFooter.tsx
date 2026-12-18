import Link from "../Link";
import { FootageWordmark } from "./FootageWordmark";
import { StarChart } from "./StarChart";

import "./StarChartFooter.css";

interface StarChartFooterProps {
  /**
   * `"full"` (the default) is the landing page's: the tagline beside every
   * link, and DREAMPORT along the bottom edge with the footage in its
   * letters. `"small"` is every signed-in page's (#301): the tagline, the
   * legal links and the copyright on one band, no wordmark.
   */
  size?: "full" | "small";
}

/**
 * Dreamport's footer (#300): Midnight under a faint star chart, the
 * tagline beside sky links.
 */
export function StarChartFooter({ size = "full" }: StarChartFooterProps) {
  if (size === "small") {
    return (
      <footer className="star-chart-footer star-chart-footer--small">
        <StarChart />
        <div className="star-chart-footer-content">
          <p className="star-chart-footer-tagline">
            Keep dreaming, keep building.
          </p>
          <ul className="star-chart-footer-links">
            <li>
              <Link href="/privacy">Privacy Policy</Link>
            </li>
            <li>
              <Link href="/terms">Terms of Service</Link>
            </li>
            <li>
              <Link href="/copyright">Copyright</Link>
            </li>
          </ul>
          <small className="star-chart-footer-copyright">
            © 2026 Dreamport
          </small>
        </div>
      </footer>
    );
  }

  return (
    <footer className="star-chart-footer">
      <StarChart />
      <div className="star-chart-footer-content">
        <p className="star-chart-footer-tagline">
          Keep dreaming, keep building.
        </p>
        <ul className="star-chart-footer-links">
          <li>
            <Link href="/login">Log In</Link>
          </li>
          <li>
            <Link href="/about">About</Link>
          </li>
          <li>
            <Link href="https://ianjmacintosh.com/contact" external>
              Contact
            </Link>
          </li>
          <li>
            <Link href="/privacy">Privacy Policy</Link>
          </li>
          <li>
            <Link href="/terms">Terms of Service</Link>
          </li>
          <li>
            <Link href="/copyright">Copyright</Link>
          </li>
        </ul>
        <small className="star-chart-footer-copyright">© 2026 Dreamport</small>
      </div>
      <div className="star-chart-footer-mark" aria-hidden="true">
        <FootageWordmark word="DREAMPORT" />
      </div>
    </footer>
  );
}

export default StarChartFooter;

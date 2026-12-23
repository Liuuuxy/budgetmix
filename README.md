# BudgetMix project website

This is a static, self-contained site. Open `index.html` locally or run `python3 -m http.server 8000` in the extracted folder. All paths are relative, so the site can live under a repository subdirectory.

## Publish on GitHub Pages

1. Place the extracted files at the root of the intended repository branch. Keep `index.html`, `media`, `fonts`, and the other site files together.
2. In the repository's **Settings → Pages**, select **Deploy from a branch**, select that branch and the **/(root)** folder, and save.
3. Open the published URL shown in Pages. Check the paper and the robot demos. GitHub's [publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) describes the branch option.

The page includes author names, personal homepage links, robot footage, and the supplied manuscript. Review these before making the repository or page public.

## Link below the paper abstract

With the manuscript's `hyperref` package enabled, put the following after `\end{abstract}`. Replace the example URL with the verified Pages URL.

```tex
\begin{center}
  \small\href{https://OWNER.github.io/REPOSITORY/}{Project website and robot demonstrations}
\end{center}
```

## Update the material

- For the Unitree G1, add `media/banana.mp4` and `media/tube.mp4`, using H.264 for playback. Each video independently replaces its own pair of stills when the browser can play it. Until then, the page displays head-camera frames from the manuscript.
- The lift demonstrations use two synchronized composites, `media/lift-comparison.mp4` and `media/lift-progression.mp4`. Their camera rows are 420 by 210 pixels. Both run for 20 seconds at 10 fps. The GIF downloads retain the captioned layout.
- To update the manuscript, replace `BudgetMix.pdf` and review the page's abstract, data and links for consistency.
- The collection widget in `model.js` illustrates the method using assumed parameters and synthetic evaluations. The experiments and G1 results in `site.js` are from the supplied manuscript. The code for the original experiments is separate from the website.
- The opening video is a short excerpt from the BudgetMix trial in the equal-cost comparison. Task images and G1 frames come from the paper. DM Sans and Lato are bundled with their licenses in the fonts directory.

class Semanw extends ComicSource {
  name = "色漫屋";
  key = "semanw";
  version = "1.0.1";
  minAppVersion = "1.0.0";
  url = "https://semanw.com/";
  settings = {
    downloadThreads: {
      title: "离线下载并发数",
      type: "select",
      options: [
        { value: "global", text: "跟随全局设置" },
        ...Array.from({ length: 16 }, (_, index) => ({ value: index + 1, text: String(index + 1) })),
      ],
      default: "global",
    },
    preloadImageCount: {
      title: "阅读预加载图片数",
      type: "select",
      options: [
        { value: "global", text: "跟随全局设置" },
        ...Array.from({ length: 16 }, (_, index) => ({ value: index + 1, text: String(index + 1) })),
      ],
      default: "global",
    },
  };

  userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

  get baseUrl() {
    return "https://semanw.com";
  }

  get requestHeaders() {
    return {
      "User-Agent": this.userAgent,
      Referer: this.baseUrl + "/",
    };
  }

  resolveUrl(value, relativeTo = this.baseUrl + "/") {
    const input = typeof value === "string" ? value.trim() : "";
    if (!input) return "";
    if (/^[a-z][a-z0-9+.-]*:/i.test(input)) return input;
    const schemeEnd = relativeTo.indexOf("://");
    const authorityEnd = relativeTo.indexOf("/", schemeEnd + 3);
    const origin = authorityEnd < 0 ? relativeTo : relativeTo.slice(0, authorityEnd);
    const scheme = relativeTo.slice(0, schemeEnd);
    if (input.startsWith("//")) return scheme + ":" + input;
    if (input.startsWith("/")) return origin + input;
    const pathStart = authorityEnd < 0 ? relativeTo.length : authorityEnd;
    const basePath = relativeTo.slice(pathStart).split(/[?#]/, 1)[0];
    const baseDir = basePath.endsWith("/") ? basePath : basePath.slice(0, basePath.lastIndexOf("/") + 1);
    const combined = (baseDir + input).split(/[?#]/, 1)[0];
    const segments = [];
    for (const part of combined.split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") segments.pop();
      else segments.push(part);
    }
    const suffixAt = input.search(/[?#]/);
    return origin + "/" + segments.join("/") + (suffixAt < 0 ? "" : input.slice(suffixAt));
  }

  parseComic(card) {
    const anchor = card.querySelector('a[href*="/read-comics/"]') || card;
    const href = anchor.attributes.href || "";
    const id = href.match(/\/read-comics\/(\d+)\.html(?:[?#].*)?$/)?.[1];
    if (!id) return null;
    const title = anchor.attributes.title?.trim() || anchor.attributes["aria-label"]?.trim() || card.querySelector(".comics-card__title")?.text.trim() || anchor.text.trim();
    const image = card.querySelector("amp-img") || card.querySelector("img");
    const cover = image?.attributes["data-original"] || image?.attributes["data-src"] || image?.attributes.src || "";
    return {
      id,
      title,
      cover: this.resolveUrl(cover),
      description: card.querySelector(".tags")?.text.trim() || "",
    };
  }

  parseComicList(document) {
    const comics = [];
    for (const card of document.querySelectorAll(".comics-card")) {
      const comic = this.parseComic(card);
      if (comic) comics.push(comic);
    }
    return comics;
  }

  getMaxPage(document, page) {
    const pages = document.querySelectorAll('a[href*="/page/"]')
      .map((node) => Number(node.attributes.href.match(/\/page\/(\d+)/)?.[1] || 0))
      .filter((number) => number > 0);
    return Math.max(Number(page) || 1, ...pages);
  }

  explore = [
    {
      title: "首页",
      type: "singlePageWithMultiPart",
      load: async () => {
        const response = await Network.get(this.baseUrl + "/", this.requestHeaders);
        if (response.status !== 200) throw new Error(`色漫屋：首页请求失败（HTTP ${response.status}）。`);
        const document = new HtmlDocument(response.body);
        try {
          const comics = this.parseComicList(document);
          if (!comics.length) throw new Error("色漫屋：首页没有可识别的漫画列表。");
          return { "推荐漫画": comics };
        } finally { document.dispose(); }
      },
    },
    {
      title: "最新更新",
      type: "multiPageComicList",
      load: async (page) => {
        const response = await Network.get(this.baseUrl + "/last-comics", this.requestHeaders);
        if (response.status !== 200) throw new Error(`色漫屋：最新漫画请求失败（HTTP ${response.status}）。`);
        const document = new HtmlDocument(response.body);
        try { return { comics: this.parseComicList(document), maxPage: this.getMaxPage(document, page) }; }
        finally { document.dispose(); }
      },
    },
    {
      title: "熱門",
      type: "multiPageComicList",
      load: async (page) => {
        const response = await Network.get(this.baseUrl + "/hot-comics", this.requestHeaders);
        if (response.status !== 200) throw new Error(`色漫屋：热门漫画请求失败（HTTP ${response.status}）。`);
        const document = new HtmlDocument(response.body);
        try { return { comics: this.parseComicList(document), maxPage: this.getMaxPage(document, page) }; }
        finally { document.dispose(); }
      },
    },
  ];

  category = {
    title: "分類",
    parts: [
      {
        name: "類型",
        type: "fixed",
        categories: ["全部", "韩漫", "日漫", "真人", "3D漫画"],
        itemType: "category",
        categoryParams: ["all", "韩漫", "日漫", "真人", "3D漫画"],
      },
    ],
  };

  categoryComics = {
    load: async (category, param, options, page) => {
      const sort = options?.[0]?.split("-")[0] || "time";
      const state = options?.[1]?.split("-")[0] || "all";
      const path = "/comics-catas/" + encodeURIComponent(param || "all") + "/ob/" + sort + "/st/" + state + "/page/" + (page || 1);
      const response = await Network.get(this.baseUrl + path, this.requestHeaders);
      if (response.status !== 200) throw new Error(`色漫屋：分类列表请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try { return { comics: this.parseComicList(document), maxPage: this.getMaxPage(document, page) }; }
      finally { document.dispose(); }
    },
    optionLoader: async () => [
      { label: "排序", options: ["time-按时间排", "hits-按阅读排"] },
      { label: "状态", options: ["all-全部", "serialized-連載中", "completed-已完結"] },
    ],
  };

  search = {
    load: async (keyword, options, page) => {
      const url = this.baseUrl + "/cata.php?key=" + encodeURIComponent(keyword) + "&page=" + (page || 1);
      const response = await Network.get(url, this.requestHeaders);
      if (response.status !== 200) throw new Error(`色漫屋：搜索失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try { return { comics: this.parseComicList(document), maxPage: this.getMaxPage(document, page) }; }
      finally { document.dispose(); }
    },
    optionList: [],
  };

  comic = {
    loadInfo: async (id) => {
      const url = this.baseUrl + "/read-comics/" + encodeURIComponent(id) + ".html";
      const response = await Network.get(url, this.requestHeaders);
      if (response.status !== 200) throw new Error(`色漫屋：详情页请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const title = document.querySelector(".comics-detail__title")?.text.trim() || "";
        if (!title) throw new Error("色漫屋：详情页未找到漫画标题。");
        const coverNode = document.querySelector(".comics-detail amp-img") || document.querySelector(".de-info__bg");
        const coverStyle = coverNode?.attributes.style || "";
        const cover = coverNode?.attributes.src || coverStyle.match(/background-image:\s*url\(['"]?([^'")]+)['"]?\)/i)?.[1] || "";
        const description = document.querySelector(".comics-detail__desc")?.text.trim() || "";
        const chapterNodes = document.querySelectorAll(".comics-chapters__item");
        const chapters = new Map();
        for (const node of chapterNodes) {
          const href = node.attributes.href || "";
          const chapterId = href.match(/\/read-comics\/\d+\/([^/?#]+)(?:\.html)?(?:[?#].*)?$/)?.[1];
          const chapterTitle = node.attributes.title?.trim() || node.text.trim();
          if (chapterId && chapterTitle) chapters.set(this.resolveUrl(href), chapterTitle);
        }
        if (!chapters.size) throw new Error("色漫屋：详情页未找到章节目录。");
        const tags = document.querySelectorAll(".tag-list .tag").map((node) => node.text.trim()).filter(Boolean);
        const status = document.querySelector(".comics-detail__info .supporting-text")?.text.match(/(?:已完结|連載中|连载中)/)?.[0] || "";
        return new ComicDetails({
          title,
          cover: this.resolveUrl(cover),
          description,
          tags: { 标签: tags, 状态: status ? [status] : [] },
          chapters,
          url,
        });
      } finally { document.dispose(); }
    },

    loadEp: async (comicId, epId) => {
      const url = this.resolveUrl(epId, this.baseUrl + "/read-comics/" + encodeURIComponent(comicId) + ".html");
      const response = await Network.get(url, this.requestHeaders);
      if (response.status !== 200) throw new Error(`色漫屋：章节请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const images = document.querySelectorAll(".comic-contain img").map((image) =>
          this.resolveUrl(image.attributes["data-original"] || image.attributes["data-src"] || image.attributes.src || "", url)
        ).filter(Boolean);
        if (!images.length) throw new Error("色漫屋：章节没有找到正文图片。");
        return { images };
      } finally { document.dispose(); }
    },

    onImageLoad: (url) => ({
      url,
      headers: {
        "User-Agent": this.userAgent,
        Referer: this.baseUrl + "/",
        Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
      },
    }),
  };
}

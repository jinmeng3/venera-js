class Seyoumanhua extends ComicSource {
  name = "色友漫画";
  key = "seyoumanhua";
  version = "1.0.1";
  minAppVersion = "1.0.0";
  url = "https://www.seyoumanhua.top/";
  settings = {
    site_url: {
      title: "网站地址",
      type: "input",
      default: "https://www.seyoumanhua.top",
    },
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

  get baseUrl() {
    const configured = this.loadSetting("site_url");
    const raw = typeof configured === "string" && configured.trim() ? configured.trim() : this.settings.site_url.default;
    const match = raw.match(/^(https?):\/\/(?:www\.)?([^/?#]+)/i);
    return match ? `${match[1].toLowerCase()}://www.${match[2]}` : this.settings.site_url.default;
  }

  userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

  resolveUrl(value) {
    const path = typeof value === "string" ? value.trim() : "";
    if (!path) return "";
    if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return path;
    const origin = this.baseUrl;
    if (path.startsWith("//")) return `${origin.slice(0, origin.indexOf(":"))}:${path}`;
    if (path.startsWith("/")) return origin + path;
    return `${origin}/${path}`;
  }

  requestHeaders(referer = this.baseUrl + "/") {
    return { "User-Agent": this.userAgent, Referer: referer };
  }

  parseComic(item) {
    const link = item.querySelector('a[href*="/comic/"]');
    const id = link?.attributes.href?.match(/\/comic\/([^/?#]+)/)?.[1];
    if (!id) return null;
    const image = item.querySelector("img");
    const title = link?.text.trim() || image?.attributes.alt?.replace(/漫画$/, "").trim();
    if (!title) return null;
    const latest = item.querySelector(".updata a")?.text.trim() || item.querySelector("p")?.text.trim() || "";
    return {
      id,
      title,
      cover: this.resolveUrl(image?.attributes["data-original"] || image?.attributes.src || ""),
      description: latest,
    };
  }

  parseComicList(items) {
    const comics = [];
    for (const item of items) {
      const comic = this.parseComic(item);
      if (comic) comics.push(comic);
    }
    return comics;
  }

  get explore() {
    return [{
      title: "色友漫画",
      type: "singlePageWithMultiPart",
      load: async () => {
        const response = await Network.get(this.baseUrl + "/", this.requestHeaders());
        if (response.status !== 200) throw new Error(`色友漫画首页请求失败（HTTP ${response.status}）。`);
        const document = new HtmlDocument(response.body);
        try {
          const sections = {};
          for (const section of document.querySelectorAll(".cy_wide_list")) {
            const title = section.querySelector("span")?.text.trim();
            const comics = this.parseComicList(section.querySelectorAll("li"));
            if (title && comics.length) sections[title] = comics;
          }
          const latest = this.parseComicList(document.querySelectorAll(".cy_new_list li"));
          if (latest.length) sections["最新更新"] = latest;
          if (!Object.keys(sections).length) throw new Error("色友漫画首页没有可识别的漫画列表。");
          return sections;
        } finally {
          document.dispose();
        }
      },
    }];
  }

  category = {
    title: "分类",
    parts: [{
      name: "分类",
      type: "fixed",
      categories: ["全部", "都市", "恋爱", "出版漫画", "校园", "萝莉", "有夫之婦", "日漫", "後宮", "3D", "校園", "好友", "耽美", "不倫", "动作", "調教", "巨乳", "同居", "女大生", "大尺度", "浪漫", "狗血劇", "肉慾", "正妹", "淫荡"],
      itemType: "category",
      categoryParams: ["all", "5", "6", "35", "8", "9", "22", "34", "33", "32", "31", "30", "29", "28", "27", "26", "25", "24", "23", "21", "20", "19", "18", "17", "13"],
    }],
  };

  categoryComics = {
    load: async (category, param, options, page) => {
      const path = param === "all" ? "/index.php/category/" : `/index.php/category/list/${encodeURIComponent(param)}`;
      const response = await Network.get(`${this.baseUrl}${path}?page=${page}`, this.requestHeaders());
      if (response.status !== 200) throw new Error(`色友漫画分类请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const comics = this.parseComicList(document.querySelectorAll(".cy_list_mh > ul"));
        const pages = document.querySelectorAll('a[href*="page="]').map((a) => Number(a.attributes.href.match(/[?&]page=(\d+)/)?.[1])).filter(Number.isFinite);
        return { comics, maxPage: pages.length ? Math.max(...pages) : page };
      } finally {
        document.dispose();
      }
    },
    optionList: [],
  };

  search = {
    load: async (keyword, options, page) => {
      const response = await Network.get(`${this.baseUrl}/index.php/search?key=${encodeURIComponent(keyword)}&page=${page}`, this.requestHeaders());
      if (response.status !== 200) throw new Error(`色友漫画搜索失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const comics = this.parseComicList(document.querySelectorAll(".cy_list_mh > ul"));
        const pages = document.querySelectorAll('a[href*="page="]').map((a) => Number(a.attributes.href.match(/[?&]page=(\d+)/)?.[1])).filter(Number.isFinite);
        return { comics, maxPage: pages.length ? Math.max(...pages) : page };
      } finally {
        document.dispose();
      }
    },
    optionList: [],
  };

  comic = {
    loadInfo: async (id) => {
      const comicUrl = `${this.baseUrl}/index.php/comic/${encodeURIComponent(id)}`;
      const response = await Network.get(comicUrl, this.requestHeaders());
      if (response.status !== 200) throw new Error(`色友漫画详情请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const title = document.querySelector(".cy_title h1")?.text.trim();
        if (!title) throw new Error("色友漫画详情页没有找到漫画标题。");
        const chapters = new Map();
        for (const link of document.querySelectorAll('.cy_plist a[href*="/chapter/"]')) {
          const chapterId = link.attributes.href.match(/\/chapter\/([^/?#]+)/)?.[1];
          const chapterTitle = link.querySelector("p")?.text.trim() || link.text.trim();
          if (chapterId && chapterTitle) chapters.set(chapterId, chapterTitle);
        }
        const cover = document.querySelector(".cy_info_cover img")?.attributes["data-original"] || document.querySelector(".cy_info_cover img")?.attributes.src || "";
        const description = document.querySelector("#comic-description")?.text.trim() || document.querySelector(".cy_desc")?.text.trim() || "";
        const author = document.querySelector('.cy_xinxi a[href*="/search?key="]')?.text.trim() || "";
        const tags = document.querySelectorAll('.cy_xinxi a[href*="/category/"]').map((node) => node.text.trim()).filter(Boolean);
        return new ComicDetails({
          title,
          cover: this.resolveUrl(cover),
          description,
          tags: { 作者: author ? [author] : [], 标签: tags },
          chapters,
          url: comicUrl,
        });
      } finally {
        document.dispose();
      }
    },

    loadEp: async (comicId, epId) => {
      const chapterUrl = `${this.baseUrl}/index.php/chapter/${encodeURIComponent(epId)}`;
      const response = await Network.get(chapterUrl, this.requestHeaders());
      if (response.status !== 200) throw new Error(`色友漫画章节请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const images = document.querySelectorAll(".rd-article__pic img").map((image) => this.resolveUrl(image.attributes["data-original"] || image.attributes.src || "")).filter(Boolean);
        if (!images.length) throw new Error("色友漫画章节页没有找到正文图片。");
        return { images };
      } finally {
        document.dispose();
      }
    },

    onImageLoad: (url) => ({ url, headers: this.requestHeaders(this.baseUrl + "/") }),
    link: {
      domains: ["seyoumanhua.top", "seyoumanhua.com"],
      linkToId: (url) => url.match(/\/comic\/([^/?#]+)/)?.[1] || null,
    },
  };
}

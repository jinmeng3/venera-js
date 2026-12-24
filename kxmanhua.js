class Kxmanhua extends ComicSource {
  name = "开心看漫画";
  key = "kxmanhua";
  version = "1.0.1";
  minAppVersion = "1.0.0";
  url = "https://raw.githubusercontent.com/jinmeng3/venera-js/main/kxmanhua.js";
  baseUrl = "https://kxmanhua.com";
  userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

  requestHeaders = {
    "User-Agent": this.userAgent,
    Referer: this.baseUrl + "/",
  };

  parseComic(element) {
    const link = element.querySelector(".product__item__text a") || element.querySelector('a[href^="/manga/"]');
    const id = link?.attributes.href.match(/\/manga\/(\d+)/)?.[1];
    if (!id) throw new Error("开心看漫画：漫画卡片缺少详情链接。");
    const image = element.querySelector(".product__item__pic");
    const cover = image?.attributes["data-setbg"] || image?.querySelector("img")?.attributes.src || "";
    return {
      id,
      title: link.text.trim(),
      cover: cover ? new URL(cover, this.baseUrl).href : "",
      description: element.querySelector(".ep")?.text.trim() || "",
    };
  }

  parseComicList(document) {
    return document.querySelectorAll(".product__item").map((item) => {
      try { return this.parseComic(item); } catch (_) { return null; }
    }).filter(Boolean);
  }

  getMaxPage(document, page) {
    const pages = document.querySelectorAll(".product__pagination a")
      .map((link) => Number(link.attributes.href.match(/[?&]page=(\d+)/)?.[1] || 0))
      .filter((value) => value > 0);
    return pages.length ? Math.max(...pages) : page;
  }

  explore = [
    {
      title: "开心看漫画",
      type: "singlePageWithMultiPart",
      load: async () => {
        const response = await Network.get(this.baseUrl + "/", this.requestHeaders);
        if (response.status !== 200) throw new Error(`开心看漫画：首页请求失败（HTTP ${response.status}）。`);
        const document = new HtmlDocument(response.body);
        try {
          const comics = this.parseComicList(document);
          if (!comics.length) throw new Error("开心看漫画：首页没有可识别的漫画列表。");
          return { 最近更新: comics };
        } finally {
          document.dispose();
        }
      },
    },
  ];

  category = {
    title: "开心看漫画",
    parts: [
      {
        name: "漫画类型",
        type: "fixed",
        categories: ["全部漫画", "3D漫画", "韩漫", "日漫", "真人漫画", "耽美BL漫画"],
        itemType: "category",
        categoryParams: ["0", "1", "2", "3", "4", "5"],
      },
    ],
  };

  categoryComics = {
    load: async (category, param, options, page) => {
      const type = ["0", "1", "2", "3", "4", "5"].includes(param) ? param : "0";
      const complete = ["1", "2", "3"].includes(options[0]) ? options[0] : "1";
      const orderby = ["1", "2", "3"].includes(options[1]) ? options[1] : "1";
      const url = `${this.baseUrl}/manga/library?type=${type}&complete=${complete}&page=${page}&orderby=${orderby}`;
      const response = await Network.get(url, this.requestHeaders);
      if (response.status !== 200) throw new Error(`开心看漫画：分类列表请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        return {
          comics: this.parseComicList(document),
          maxPage: this.getMaxPage(document, page),
        };
      } finally {
        document.dispose();
      }
    },
    optionList: [
      { options: ["1-全部", "2-完结", "3-连载"] },
      { options: ["1-最热门", "2-最近更新", "3-最新上架"] },
    ],
  };

  search = {
    load: async (keyword, options, page) => {
      const url = `${this.baseUrl}/manga/search?keyword=${encodeURIComponent(keyword)}&page=${page}`;
      const response = await Network.get(url, this.requestHeaders);
      if (response.status !== 200) throw new Error(`开心看漫画：搜索失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        return {
          comics: this.parseComicList(document),
          maxPage: this.getMaxPage(document, page),
        };
      } finally {
        document.dispose();
      }
    },
    optionList: [],
  };

  comic = {
    loadInfo: async (id) => {
      const response = await Network.get(`${this.baseUrl}/manga/${encodeURIComponent(id)}`, this.requestHeaders);
      if (response.status !== 200) throw new Error(`开心看漫画：详情页请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const titleNode = document.querySelector(".anime__details__title");
        const title = titleNode?.querySelector("h3")?.text.trim();
        if (!title) throw new Error("开心看漫画：详情页未找到漫画标题。");
        const cover = document.querySelector(".anime__details__pic")?.attributes["data-setbg"] || "";
        const subtitles = titleNode.querySelectorAll("span").map((node) => node.text.trim());
        const author = subtitles.find((text) => text.startsWith("作者："))?.replace(/^作者：/, "") || "";
        const synopsis = document.querySelectorAll(".anime__details__text p")
          .map((node) => node.text.trim()).find(Boolean) || "";
        const widget = document.querySelector(".anime__details__widget");
        const category = widget?.querySelector("a")?.text.trim() || "";
        const tagLine = widget?.querySelectorAll("li").find((node) => node.text.includes("标签："))?.text || "";
        const tags = tagLine.replace(/^.*?标签：/s, "").trim().split(/\s+/).filter(Boolean);
        const updateText = widget?.text.match(/最近更新：\s*(\d{4}-\d{2}-\d{2})/)?.[1] || "";
        const chapters = new Map();
        document.querySelectorAll(".chapter_list a[href*='/detail/']").forEach((node) => {
          const href = node.attributes.href;
          if (href) chapters.set(new URL(href, this.baseUrl).href, node.text.trim());
        });
        if (!chapters.size) throw new Error("开心看漫画：详情页未找到章节目录。");
        return new ComicDetails({
          title,
          cover: cover ? new URL(cover, this.baseUrl).href : "",
          description: synopsis,
          tags: { 作者: author ? [author] : [], 分类: category ? [category] : [], 标签: tags },
          chapters,
          updateTime: updateText,
          url: `${this.baseUrl}/manga/${encodeURIComponent(id)}`,
        });
      } finally {
        document.dispose();
      }
    },

    loadEp: async (comicId, epId) => {
      const url = new URL(epId, this.baseUrl).href;
      const response = await Network.get(url, this.requestHeaders);
      if (response.status !== 200) throw new Error(`开心看漫画：章节请求失败（HTTP ${response.status}）。`);
      const document = new HtmlDocument(response.body);
      try {
        const images = document.querySelectorAll('img[src*="/webtoon/content/"]').map((image) => {
          const imageUrl = image.attributes["data-src"] || image.attributes.src;
          return imageUrl ? new URL(imageUrl, this.baseUrl).href : "";
        }).filter(Boolean);
        if (!images.length) throw new Error("开心看漫画：章节没有找到正文图片。");
        return { images };
      } finally {
        document.dispose();
      }
    },

    onImageLoad: (url) => ({
      url,
      headers: {
        "User-Agent": this.userAgent,
        Referer: this.baseUrl + "/",
        Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
      },
    }),

    link: {
      domains: ["kxmanhua.com", "kxkmh.xyz"],
      linkToId: (url) => url.match(/\/manga\/(\d+)/)?.[1] || null,
    },
  };
}
